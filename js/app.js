(function () {
  'use strict';
  const G = window.Geo, M = window.Model, R = window.Render, { recognize } = window.Recognizer;
  const E = window.Edit, P = window.Parts, Mg = window.Merge, L = window.Library, H = window.Handwriting, S = window.Symbols;
  const U = window.Units, W = window.Walls, projects = window.Projects.create();
  const $ = (id) => document.getElementById(id);

  const STORE = 'floorplan.v1', MEMORY = 'floorplan.memory.v1', WRITING = 'floorplan.writing.v1';
  const canvas = $('board'), ctx = canvas.getContext('2d'), stage = $('stage');
  const ask = $('ask'), chip = $('chip'), labelForm = $('label-form'), labelInput = $('label-input');
  const inspector = $('inspector');

  const Fl = window.Floors;
  const state = { floors: [], floor: 'g', elements: [], layers: [M.newLayer('Plan')], active: '', images: {}, units: 'm', autocorrect: true,
    show: { names: true, inside: true, outside: true, centre: false, openings: true, area: true, angles: true },
    together: true, doubleTap: true, pressure: false,
    grid: 0.5, snapTo: 'square', precision: 2, rulers: false, snap: 0.1,
    wallThickness: 0.15, sizeAs: 'inside', lockWalls: false, snapping: 'light', holdOrigin: false, materials: [] };
  let switching = false; // another project is about to load; this one must not save over it
  const brush = { type: 'pen', color: '#1c2326', size: 3 };
  let fingerDown = null; // where a finger tap began
  const FINGER = 'floorplan.finger.v1';
  let fingerMoves = true; // fingers move the page and the Pencil draws, unless switched off in Options
  try { fingerMoves = localStorage.getItem(FINGER) !== 'off'; } catch { /* keep the default */ }
  const COLOUR_KEY = 'floorplan.colour.v1';
  let colour = true; // the plan is in colour unless switched to black and white
  try { colour = localStorage.getItem(COLOUR_KEY) !== 'off'; } catch { /* keep the default */ }
  Render.setColour(colour);
  const DRAFT_KEY = 'floorplan.draft.v1';
  let drafting = false; // a clean black and white drawing
  try { drafting = localStorage.getItem(DRAFT_KEY) === 'on'; } catch { /* keep the default */ }
  Render.setDraft(drafting);
  const DRAWING_KEY = 'floorplan.drawing.v1';
  let drawing = { walls: 'solid', weight: 1 };
  try { Object.assign(drawing, JSON.parse(localStorage.getItem(DRAWING_KEY) || '{}')); } catch { /* keep the defaults */ }
  Render.setDrawing(drawing);
  let penSeen = fingerMoves; // fingers only move the page
  const view = { x: 40, y: 40, scale: 60, dpr: 1 };
  const history = { past: [], future: [] };
  let memory = [];
  let tool = 'draw';
  const selected = new Set(); // ids
  let hoverId = null;
  let pending = null;   // a stroke waiting for the user's answer
  let lastGuess = null; // the last auto-correction, so it can be changed
  let action = null;    // current pointer gesture
  let lastBuilt = { key: '', mesh: null }; // the last 3D model, used again while nothing in it has changed
  let ghost = null;     // raw ink fading out after a correction
  let spaceDown = false;
  let placing = null;   // a library item waiting to be put down
  let corner = null;    // the room corner last touched, so it can be removed
  let wallPick = null;  // the one wall last touched, so its thickness can be set
  let dragMode = 'move'; // what dragging a wall does: 'move', 'pull' a point out of it, or 'bend' it
  let lastTap = null;
  let word = [];        // strokes of a word still being written
  let wordTimer;
  let writing = [];     // examples of this person's handwriting
  let held = [];        // small Draw strokes, kept a moment in case they are letters
  let heldTimer;
  let settled = null;   // writing just judged, so the next letter can still join it
  let toolBeforeErase = 'draw';
  const pointers = new Map();

  /* ---------- storage ---------- */

  const isPoint = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  function isElement(e) {
    if (!e || typeof e.id !== 'string' || !(e.type in M.TYPE_NAMES)) return false;
    if (e.type === 'ink') {
      return Array.isArray(e.pts) && e.pts.length > 1 && e.pts.every(isPoint)
        && /^#[0-9a-f]{6}$/i.test(e.color) && e.width > 0;
    }
    if (e.type === 'image' && typeof e.src !== 'string') return false;
    if (e.type === 'text') return isPoint(e.p) && typeof e.text === 'string';
    if (e.type === 'room' || e.type === 'sketch') return Array.isArray(e.pts) && e.pts.length > 1 && e.pts.every(isPoint);
    if (M.LINEAR.includes(e.type)) return isPoint(e.a) && isPoint(e.b);
    if (e.type === 'curve') return isPoint(e.c) && [e.r, e.start, e.sweep].every(Number.isFinite);
    return isPoint(e.c) && [e.w, e.h, e.angle].every(Number.isFinite) && e.w > 0 && e.h > 0;
  }

  /* Fill in what older or hand-edited files lack, and drop what cannot be read. */
  function readDrawing(data) {
    const layers = (Array.isArray(data.layers) ? data.layers : [])
      .filter((l) => l && typeof l.id === 'string')
      .map((l) => ({ id: l.id, name: String(l.name || 'Layer').slice(0, 40), visible: l.visible !== false,
        locked: !!l.locked, opacity: Math.min(1, Math.max(0.1, Number(l.opacity) || 1)) }));
    if (!layers.length) layers.push(M.newLayer('Plan'));
    const ids = new Set(layers.map((l) => l.id));
    const elements = (Array.isArray(data.elements) ? data.elements : []).filter(isElement)
      .map((e) => (ids.has(e.layer) ? e : { ...e, layer: layers[0].id }))
      // a library name that no longer fits what is drawn
      .map((e) => (e.item === 'Chandelier, brass branches, clear globes' ? { ...e, item: 'Chandelier, brass branches, glass globes' } : e))
      // floors over stairs were once kept as furniture
      .map((e) => (e.style === 'floorfill' && e.type === 'furniture' ? { ...e, type: 'floorover' } : e))
      .map(M.folded);
    // a wall fitting saved side-on to its wall is turned to sit flat on it
    for (const [i, e] of elements.entries()) if (M.wallBacked(e)) elements[i] = E.snapToWall(e, elements, 0.2, data.wallThickness || undefined, true);
    const active = ids.has(data.active) ? data.active : layers[layers.length - 1].id;
    return { elements, layers, active };
  }

  function readPlan(data) {
    const drawing = readDrawing(data);
    const images = {};
    for (const [key, src] of Object.entries(data.images || {})) {
      if (typeof src === 'string' && src.startsWith('data:image/')) images[key] = src;
    }
    let floors = (Array.isArray(data.floors) ? data.floors : []).filter((f) => f && typeof f.id === 'string').map((f) => {
      const about = { id: f.id, name: String(f.name || 'Floor').slice(0, 40) };
      for (const key of ['height', 'slab', 'elev']) if (Number.isFinite(f[key])) about[key] = f[key];
      return f.id === data.floor ? about : { ...about, ...readDrawing(f) };
    });
    if (!floors.some((f) => f.id === data.floor) || !floors.some((f) => f.id === Fl.GROUND)) floors = [];
    return { ...drawing, images, floors, floor: floors.length ? data.floor : Fl.GROUND, design: window.Advice ? window.Advice.clean(data.design) : data.design, // cleaned when the assistant's rules arrive
      materials: window.MatLib.clean(data.materials), // the person's own materials used here
      // the site plan is kept as written and read by its own module when opened; most plans have none
      lot: data.lot && typeof data.lot === 'object' ? data.lot : null, roof: window.Roof.clean(data.roof), grade: window.Grade.clean(data.grade) };
  }

  /* The plan with only the pictures it still uses. */
  function stored() {
    const used = new Set(Fl.everything(state).filter((e) => e.type === 'image').map((e) => e.src));
    return { ...state, images: Object.fromEntries(Object.entries(state.images).filter(([k]) => used.has(k))) };
  }

  let saveTimer;
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); };
  // only what is still waiting: a tab left open must not write over newer work as it closes
  window.addEventListener('pagehide', () => { if (saveTimer !== undefined) save(); });
  function save() {
    clearTimeout(saveTimer);
    saveTimer = undefined;
    if (switching || viewOnly) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(stored()));
      localStorage.setItem(MEMORY, JSON.stringify(memory));
    } catch {
      say('This browser is not saving your plan. Use Save file to keep it.');
    }
    scheduleBackup();
    scheduleSync();
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(STORE));
      if (data && Array.isArray(data.elements)) {
        Object.assign(state, data, readPlan(data));
        if (!data.show) { // plans saved when there was one switch and a choice of sides
          const on = data.showDimensions !== false, sides = data.sides || 'both';
          state.show = { inside: on && (sides === 'both' || sides === 'inside'), outside: on && (sides === 'both' || sides === 'outside'),
            centre: on && sides === 'centre', openings: on, area: on, angles: on };
        }
        delete state.showDimensions;
        delete state.sides;
        // plans saved before grids could be chosen count in feet to the nearest inch
        if (data.units === 'ft' && !(data.precision >= 1 && data.grid)) Object.assign(state, { precision: 16, grid: U.FOOT, snap: U.INCH * 3 });
        if (!(data.wallThickness > 0)) state.wallThickness = U.usualThickness(state.units);
      }
      const m = JSON.parse(localStorage.getItem(MEMORY));
      if (Array.isArray(m)) memory = m;
      const w = JSON.parse(localStorage.getItem(WRITING));
      if (Array.isArray(w)) writing = w.filter((t) => typeof t.word === 'string' && t.word.length <= 30 && Array.isArray(t.columns));
    } catch { /* a damaged save starts a blank plan */ }
    if (state.person && !(isPoint(state.person) && Number.isFinite(state.person.yaw))) delete state.person;
  }

  /* ---------- history ---------- */

  const snapshot = () => JSON.stringify({ elements: state.elements, layers: state.layers,
    floors: state.floors, floor: state.floor, wallHeight: state.wallHeight, design: state.design, lot: state.lot || null, roof: state.roof || null, grade: state.grade || null });

  function commit(next, layers = state.layers, floors = null) {
    if (viewOnly) { refuseChange(); return; }
    history.past.push(snapshot());
    if (history.past.length > 200) history.past.shift();
    history.future.length = 0;
    if (floors) Object.assign(state, floors); // another floor, or other floors, come with it
    if (window.Versions.LAUNCHED && window.Redrawn) { // a piece newly placed notes its look, so later drawings leave it alone
      const had = new Set(state.elements.map((e) => e.id));
      next = next.map((e) => (e.style === 'model' && !had.has(e.id) ? window.Versions.stamp(e, window.Redrawn.looks(e.model)) : e));
    }
    // walls drawn inside a room close off spaces that can be named on their own
    state.elements = window.Spaces.sync(fallen(next.map(M.folded)), state.wallThickness);
    state.layers = layers;
    noteChange();
    changed();
  }

  /* Anything that stood on something now gone comes down to the floor. */
  function fallen(elements) {
    const ids = new Set(elements.map((e) => e.id));
    if (!elements.some((e) => e.sits && !ids.has(e.sits))) return elements;
    return elements.map((e) => { if (!e.sits || ids.has(e.sits)) return e; const { sits, lift, ...rest } = e; return rest; });
  }

  /* Undo restores which layers exist, but not whether they are shown, locked or faded. */
  function restore(json) {
    const data = JSON.parse(json);
    const now = new Map(state.layers.map((l) => [l.id, l]));
    state.elements = data.elements;
    state.floors = data.floors || [];
    state.floor = data.floor || Fl.GROUND;
    state.wallHeight = data.wallHeight;
    if (data.design) state.design = data.design;
    state.lot = data.lot || null;
    state.roof = data.roof || null;
    state.grade = data.grade || null;
    state.layers = data.layers.map((l) => {
      const c = now.get(l.id);
      return c ? { ...l, visible: c.visible, locked: c.locked, opacity: c.opacity } : l;
    });
  }

  function stepHistory(from, to) {
    closePopups();
    if (!from.length) return;
    to.push(snapshot());
    restore(from.pop());
    for (const id of selected) if (!byId(id)) selected.delete(id);
    changed();
  }
  const undo = () => {
    if (held.length) {
      held.pop();
      waitForLetters();
      draw();
      return;
    }
    if (!word.length) { stepHistory(history.past, history.future); return; }
    word.pop(); // while writing, undo takes back the last pen stroke
    waitForWord();
    draw();
  };
  const redo = () => stepHistory(history.future, history.past);

  /* Floors the program built over stairs keep up with the stairs, the heights and the floor thickness. */
  function followStairs() {
    if (action || !window.StairPlan) return;
    if (!state.elements.some((e) => e.made) && !state.floors.some((f) => (f.elements || []).some((e) => e.made))) return;
    const floors = floorsNow(), changes = window.StairPlan.refit(floors);
    if (!changes) return;
    for (const [i, elements] of Object.entries(changes)) {
      const id = floors[i].id;
      if (id === (state.floor || Fl.GROUND)) state.elements = elements;
      else state.floors = state.floors.map((f) => (f.id === id ? { ...f, elements } : f));
    }
  }

  // someone else's project, shared to be looked at: nothing done here changes or is saved
  let viewOnly = false;
  const refuseChange = () => say('View only. Make an editable copy to change it.');
  let workspace = null; // where the 3D view sits; made with the rest of the 3D code below
  let edit3d = null; // changing things from the 3D view; made with the rest of the 3D code below
  let assist = null; // the Design Assistant panel, made further down
  const loaded = {}; // which of the later groups of scripts are here and set up
  /* The project's own materials decide how some surfaces are built, so floors already built are built again. */
  const useMaterials = () => { if (window.MatLib.setCustom(state.materials)) window.Mesh3D?.forgetFloors(); };
  function changed() {
    useMaterials();
    followStairs();
    if (!state.layers.some((l) => l.id === state.active)) state.active = state.layers[state.layers.length - 1].id;
    renderLayers();
    $('floors-summary').textContent = state.floors.length > 1 ? (state.floors.find((f) => f.id === state.floor) || {}).name || 'Floors' : 'Floors';
    $('undo').disabled = !history.past.length;
    $('redo').disabled = !history.future.length;
    $('empty').hidden = state.elements.length > 0 || !!pending;
    save();
    refreshInspector();
    draw();
    if (edit3d) edit3d.sync();
    if (workspace) workspace.stale();
    if (assist) assist.changed();
  }

  const replaceElement = (id, next) => commit(state.elements.map((e) => (e.id === id ? next : e)));
  const byId = (id) => state.elements.find((e) => e.id === id);
  const visible = () => M.visibleElements(state);
  const editable = () => M.editableElements(state);
  const BUILDING = ['wall', 'room', 'curve', 'door', 'sliding', 'opening', 'window'];
  /* What Select, Lasso and the eraser can touch. Locked walls stay put. */
  const pickable = () => {
    const unnamed = M.hiddenNotes(state.elements, state.show);
    return editable().filter((e) => !unnamed.has(e.id) && !(state.lockWalls && BUILDING.includes(e.type)));
  };
  const activeLayer = () => state.layers.find((l) => l.id === state.active);
  const onActive = (el) => ({ ...el, layer: state.active });
  const only = () => (selected.size === 1 ? byId([...selected][0]) : undefined);
  /* Which way a driveway, path or paving runs downhill, from the same ground as 3D and the site plan. */
  const PAVED = /^(driveway|parking|concreteslab|asphalt|paving|pavers|gravel)$/;
  function fallLines(el) {
    if (!el || !el.c || !PAVED.test(el.style || '') || !window.Terrain || (state.floor || Fl.GROUND) !== Fl.GROUND) return [];
    const T = window.Terrain.make(floorsNow(), groundNow(), state.wallThickness);
    if (!T) return [];
    const { drop, length, steepest, toHouse } = window.Terrain.fall(T, el);
    if (drop < 0.02 && steepest < 0.01) return ['Level ground here'];
    const percent = (v) => `${Math.round(v * 100)}%`;
    const out = [`Falls ${signedLength(drop)} over its length (${percent(drop / length)}, steepest ${percent(steepest)})`];
    if (toHouse) out.push('It falls toward the house: water needs somewhere else to go');
    if (steepest > 0.12 && /^(driveway|parking|asphalt)$/.test(el.style)) out.push('Steep for a car. Your city’s bylaw sets its own limit');
    return out;
  }
  /* How high a porch or balcony stands, and what that asks of it (porch.js). */
  function porchLines(el) {
    if (!window.Porch.is(el)) return [];
    const floors = floorsNow(), i = floors.findIndex((f) => f.id === (state.floor || Fl.GROUND)), ground0 = floors.findIndex((f) => f.id === Fl.GROUND);
    if (i < ground0 || i < 0) return ['Below ground: it is drawn only on the ground floor and above'];
    const grade = groundNow(), T = window.Terrain && window.Terrain.make(floors, grade, state.wallThickness), around = window.Grade.box(floors);
    if (el.style === 'gardensteps') {
      const got = window.Porch.plan(el, { ground: (q) => (T ? T.at(q) : window.Grade.at(grade, around, q)) });
      if (got.drop <= 0.03) return ['The ground is level here, so it is drawn flat. Set ground levels under Floors and the steps follow them'];
      return [`Climbs ${signedLength(got.drop)} in ${got.steps.length} step${got.steps.length > 1 ? 's' : ''}, each ${signedLength(got.run)} deep`, ...(got.run < 0.28 ? ['The treads are shallow: make it longer for an easier climb'] : [])];
    }
    const rooms = floors[i].elements.filter((e) => e.type === 'room' && !e.zone).map((e) => M.ring(e));
    const plan = window.Porch.plan(el, { top: window.Floors.levels(floors)[i] - 0.02, ground: (q) => (T ? T.at(q) : window.Grade.at(grade, around, q)),
      wall: (q) => rooms.some((r) => G.pointInPolygon(q, r)), posts: i === ground0 });
    const high = Math.max(...plan.ring.map((q) => plan.top - (T ? T.at(q) : window.Grade.at(grade, around, q))));
    const out = [`Stands ${signedLength(Math.max(0, high))} above the ground`];
    if (el.style === 'porch') out.push(plan.steps.length ? `${plan.steps.length} step${plan.steps.length > 1 ? 's' : ''} down from the front` : 'No steps: it is at ground level, or the house is in front of it');
    out.push(plan.rails.length ? `Guard ${signedLength(plan.guard)} high on the open sides` : 'No guard needed: the drop is not over 600 mm');
    return out;
  }
  /* What fits inside a piece, how far it opens and the room to leave (assetinfo.js). */
  function showSizes(el) {
    const list = $('sel-info'), lines = [];
    if (el && el.c && window.AssetInfo) {
      const info = window.AssetInfo.of(el), step = state.units === 'm' ? 0.01 : 0.0127; // working sizes: to the half inch or centimetre
      const long = (m) => U.formatLength(Math.round(m / step) * step, state.units, state.precision);
      if (info.usable) lines.push(`Inside: ${long(info.usable.w)} wide, ${long(info.usable.d)} deep, ${long(info.usable.h)} high`);
      if (info.height && info.height.from > 0) lines.push(`Bottom ${long(info.height.from)} above the floor, top ${long(info.height.to)}`);
      if (info.sleep) lines.push(`Mattress ${long(info.sleep.w)} by ${long(info.sleep.d)}. A real bed frame is usually 3 to 6 in (8 to 15 cm) wider and longer.`);
      const out = (kinds) => Math.max(0, ...info.moves.filter((m) => kinds.includes(m.kind)).map((m) => m.depth));
      if (out(['door'])) lines.push(`Doors swing out ${long(out(['door']))}`);
      if (out(['drawer', 'pullout'])) lines.push(`Drawers pull out ${long(out(['drawer', 'pullout']))}`);
      const sides = info.clear.map((c) => c.side);
      if (sides.includes('left')) lines.push(`Leave ${long(info.clear[0].depth)} each side and at the foot to get in`);
      else if (sides.includes('back')) lines.push(`Leave ${long(info.clear[0].depth)} on both long sides`);
      else if (sides.includes('front')) lines.push(`Leave ${long(info.clear[0].depth)} clear in front`);
    }
    lines.push(...fallLines(el), ...porchLines(el));
    list.replaceChildren(...lines.map((line) => control('li', { textContent: line })));
    list.hidden = !lines.length;
  }
  function select(elements) {
    selected.clear();
    for (const el of elements) selected.add(el.id);
  }

  /* ---------- view ---------- */

  const toWorld = (p) => ({ x: (p.x - view.x) / view.scale, y: (p.y - view.y) / view.scale });
  const toScreen = (p) => ({ x: p.x * view.scale + view.x, y: p.y * view.scale + view.y });
  const local = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function resize() {
    view.dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(stage.clientWidth * view.dpr);
    canvas.height = Math.round(stage.clientHeight * view.dpr);
    draw();
  }

  /* With the page held, it stops at the rulers' 0, 0: that corner can come no
     further in than the top left. Anything already drawn beyond it stays reachable. */
  function holdPage() {
    if (!state.holdOrigin) return;
    const walls = state.elements.filter((e) => ['wall', 'room', 'curve'].includes(e.type)).flatMap(M.outline);
    const pts = visible().flatMap(M.outline).concat(walls.length ? [] : [{ x: 0, y: 0 }]);
    if (!pts.length) return;
    const found = G.bbox(pts), least = { minX: Math.min(0, found.minX), minY: Math.min(0, found.minY) }, inset = 64; // room for the ruler and the sizes written outside a wall
    view.x = Math.min(view.x, inset - least.minX * view.scale);
    view.y = Math.min(view.y, inset - least.minY * view.scale);
  }

  function zoomAt(point, factor) {
    const before = toWorld(point);
    view.scale = Math.max(4, Math.min(4000, view.scale * factor));
    view.x = point.x - before.x * view.scale;
    view.y = point.y - before.y * view.scale;
    holdPage();
    $('zoom-level').textContent = `${Math.round((view.scale / 60) * 100)}%`;
    closeChip();
    placePopups();
    draw();
  }

  /* Zoomed so one grid square is comfortable to draw against. */
  const homeScale = () => Math.max(20, Math.min(600, state.grid >= 0.25 && state.grid <= 0.5 ? Math.max(60, 30 / state.grid) : 32 / state.grid));

  function fit() {
    const pts = visible().flatMap(M.outline);
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!pts.length) { view.scale = homeScale(); view.x = 40; view.y = 40; }
    else {
      const b = G.bbox(pts);
      view.scale = Math.max(4, Math.min(600, Math.min((w - 100) / (b.w || 1), (h - 140) / (b.h || 1))));
      view.x = w / 2 - b.cx * view.scale;
      view.y = h / 2 - b.cy * view.scale;
    }
    zoomAt({ x: w / 2, y: h / 2 }, 1);
  }

  /* ---------- painting ---------- */

  let queued = false;
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(paint);
  }

  function paint(now) {
    queued = false;
    R.drawScene(ctx, state, view, stage.clientWidth, stage.clientHeight, { under: floorBelow() });
    updateScrollbars();
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
    if (levelLines) paintLevels();
    paintOverlay();
    paintPreview();
    paintDrawing();
    const px = 1 / view.scale;
    const ink = (pts, color, alpha = 1, dash, cap = 'round') => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = px * 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = cap;
      if (dash) ctx.setLineDash(dash.map((d) => d * px));
      R.path(ctx, pts);
      ctx.stroke();
      ctx.restore();
    };

    const hover = hoverId && byId(hoverId);
    if (hover) R.strokeElement(ctx, hover, tool === 'erase' ? R.DANGER : 'rgba(11, 99, 206, 0.45)', px * 5);
    const picked = selecting() && pickedWall(); // then only that wall is marked, not the room
    for (const el of state.elements) if (selected.has(el.id) && !(picked && picked.el === el)) R.strokeElement(ctx, el, R.ACCENT, px * 3);
    if (picked) {
      ctx.save();
      ctx.strokeStyle = '#c2620a';
      ctx.lineWidth = px * 6;
      ctx.lineCap = ctx.lineJoin = 'round';
      R.path(ctx, picked.line);
      ctx.stroke();
      ctx.restore();
    }
    if (state.show.warnings !== false && !drafting && !linking) drawWarnings(px); // marks would cover the lights being chosen
    paintLinks(px);
    if (assist) { assist.picked([...selected].join()); assist.paint(ctx, px); }
    if (personShown()) drawPerson(px);
    if (action && action.kind === 'measure') R.drawMeasure(ctx, view, state, { a: action.from, b: action.to });
    if (selected.size && selecting() && !(action && action.kind === 'lasso')) { drawFront(px); drawHandles(px); }
    if (action && action.kind === 'lasso' && action.pts.length > 1) ink(action.pts, R.ACCENT, 1, [8, 7], 'butt'); // square ends keep the gaps open
    if (action && action.kind === 'box') {
      const { from, to } = action;
      ink([from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }, from], R.ACCENT, 1, [6, 4]);
    }

    if (action && action.kind === 'stroke') ink(action.pts, R.ACCENT);
    if (action && action.kind === 'ink' && action.pts.length > 1) R.drawInk(ctx, inkElement(action.pts));
    if (action && action.kind === 'scale') ink([action.from, action.to], R.DANGER);
    for (const stroke of [...word, ...held]) ink(stroke, R.ACCENT);
    if (action && action.kind === 'write') ink(action.pts, R.ACCENT);
    if (pending) {
      for (const stroke of pending.result.strokes || [pending.raw]) ink(stroke, R.INK, 0.35);
      const preview = pending.result.candidates[pending.preview].elements;
      for (const e of preview) R.strokeElement(ctx, e, R.ACCENT, px * 2.5);
    }
    if (state.rulers) R.drawRulers(ctx, state, view, stage.clientWidth, stage.clientHeight);
    if (ghost) {
      const t = Math.max(0, (now - ghost.start) / 450);
      if (t >= 1) ghost = null;
      else { ink(ghost.pts, R.ACCENT, (1 - t) * 0.6); draw(); }
    }
  }

  /* ---------- what a switch works ---------- */

  /* Select a switch or a light and the plan shows what is joined to what, as the assistant reads it. "Choose lights"
     then joins and unjoins by tapping. */
  const SWITCHES = /^(switch|switch3|dimmer)$/;
  const isSwitchPiece = (e) => !!e && !!e.c && SWITCHES.test(e.style || '');
  // small electrical fittings: the panel leaves out what means nothing for them
  const isFitting = (e) => !!e && /^(outlet|outlet2|gfci|outlet240|flooroutlet|switch|switch3|dimmer|datajack|tvjack|smoke|codetector|doorbell|thermostat)$/.test(e.style || '');
  let linking = '', askedForLinks = false;
  function switchLinks() {
    const chosen = state.elements.filter((e) => selected.has(e.id) && e.c);
    if (!chosen.length || !chosen.some((e) => isSwitchPiece(e) || window.Lighting?.spec(e))) return null;
    if (!window.Controls) {
      if (!askedForLinks) { askedForLinks = true; need('engine', 'design').then(() => { refreshInspector(); draw(); }, () => { askedForLinks = false; }); }
      return null;
    }
    const rooms = state.elements.filter((e) => e.type === 'room' && (!e.zone || e.space)).map((e) => ({ id: e.id, ring: M.ring(e) }));
    const { by } = window.Controls.coverage(state.elements, rooms);
    const pairs = state.elements.filter((l) => by.has(l.id)).flatMap((l) => by.get(l.id).filter((sw) => selected.has(sw.id) || selected.has(l.id)).map((sw) => [sw, l]));
    return { chosen, pairs, by };
  }
  function paintLinks(px) {
    const got = switchLinks();
    if (!got) return;
    ctx.save();
    ctx.strokeStyle = '#7b3fb5';
    ctx.lineWidth = px * 1.6;
    ctx.setLineDash([6 * px, 4 * px]);
    for (const [sw, light] of got.pairs) {
      // bowed a little, so that lines to lights in one row can be told apart
      const mid = G.mid(sw.c, light.c), bow = { x: -(light.c.y - sw.c.y) * 0.12, y: (light.c.x - sw.c.x) * 0.12 };
      ctx.beginPath();
      ctx.moveTo(sw.c.x, sw.c.y);
      ctx.quadraticCurveTo(mid.x + bow.x, mid.y + bow.y, light.c.x, light.c.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.lineWidth = px * 2;
    for (const e of new Set(got.pairs.flat())) { ctx.beginPath(); ctx.arc(e.c.x, e.c.y, 9 * px, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  function refreshSwitchRow() {
    const got = switchLinks(), one = got && got.chosen.length === 1 ? got.chosen[0] : null;
    if (linking && (!one || one.id !== linking)) linking = '';
    const row = $('sel-switch-row');
    row.hidden = !one || !(isSwitchPiece(one) || got.by.has(one.id));
    if (row.hidden) return;
    const count = new Set(got.pairs.map(([sw, l]) => (isSwitchPiece(one) ? l.id : sw.id))).size;
    $('sel-switch-says').textContent = isSwitchPiece(one)
      ? (linking ? `Tap a light to join or unjoin it. ${count} joined.` : `Works ${count} light${count === 1 ? '' : 's'}.`)
      : (count ? `Worked by ${count} switch${count === 1 ? '' : 'es'}.` : 'No switch works this light.');
    $('sel-link').hidden = !isSwitchPiece(one);
    $('sel-switch-kind-row').hidden = !isSwitchPiece(one);
    if (isSwitchPiece(one)) $('sel-switch-kind').value = one.style;
    $('sel-link').textContent = linking ? 'Done' : 'Choose lights';
    $('sel-link').setAttribute('aria-pressed', String(!!linking));
  }
  // the same switch in the same place, as another type: what it works is kept
  $('sel-switch-kind').addEventListener('change', (e) => {
    const style = e.target.value, item = { switch: 'Switch', switch3: 'Three-way switch', dimmer: 'Dimmer switch' }[style];
    updateSelected((el) => (isSwitchPiece(el) ? { ...el, style, ...(el.item ? { item } : {}) } : el));
    refreshSwitchRow();
  });
  $('sel-link').addEventListener('click', () => { linking = linking ? '' : [...selected][0]; refreshSwitchRow(); draw(); });
  /* A tap while choosing: join or unjoin the light nearest the tap. The switch stays selected. */
  function linkAt(world) {
    const got = switchLinks();
    if (!got) { linking = ''; return; }
    const reach = Math.max(0.2, 22 / view.scale);
    const light = state.elements.filter((e) => got.by.has(e.id) && G.dist(e.c, world) <= Math.max(reach, Math.min(e.w, e.h) / 2))
      .sort((a, b) => G.dist(a.c, world) - G.dist(b.c, world))[0];
    if (!light) { say('Tap a light fitting, or press Done.'); return; }
    const now = new Set(got.pairs.filter(([sw]) => sw.id === linking).map(([, l]) => l.id));
    if (now.has(light.id)) now.delete(light.id); else now.add(light.id);
    // joined to nothing is written as such, or the switch would go back to its room's lights by itself
    commit(state.elements.map((e) => (e.id === linking ? { ...e, lights: [...now], controls: now.size ? e.controls === 'none' ? undefined : e.controls : 'none' } : e)));
    refreshSwitchRow();
  }

  /* ---------- level lines ---------- */

  /* Lines of equal ground height over the ground floor plan, from the same terrain as 3D and the site plan. */
  let levelLines = !!JSON.parse(localStorage.getItem('floorplan.prefs.v1') || '{}').levelLines;
  let linesFor = [], linesDrawn = [];
  function paintLevels() {
    if ((state.floor || Fl.GROUND) !== Fl.GROUND || !window.Terrain) return;
    const from = [state.elements, state.lot, state.grade, state.wallThickness];
    if (from.some((v, i) => v !== linesFor[i])) {
      const T = window.Terrain.make(floorsNow(), groundNow(), state.wallThickness);
      linesDrawn = T ? window.Terrain.contours(T, 0.25).filter((c) => !T.rings.some((r) => window.Terrain.within(c.line[0], r))) : [];
      linesFor = from;
    }
    const px = 1 / view.scale;
    ctx.save();
    ctx.strokeStyle = 'rgba(122, 75, 18, 0.55)';
    ctx.fillStyle = '#7a4b12';
    ctx.font = `${11 * px}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    for (const c of linesDrawn) {
      ctx.lineWidth = px * (Math.abs(c.z % 1) > 0.01 ? 0.8 : 1.6);
      ctx.beginPath();
      ctx.moveTo(c.line[0].x, c.line[0].y);
      ctx.lineTo(c.line[1].x, c.line[1].y);
      ctx.stroke();
      if (c.named) ctx.fillText(signedLength(c.z), c.line[0].x, c.line[0].y);
    }
    ctx.restore();
  }
  $('grade-lines').addEventListener('change', () => {
    levelLines = $('grade-lines').checked;
    savePrefs({ levelLines });
    linesFor = [];
    draw();
  });

  /* ---------- the person: where the 3D view starts ---------- */

  /* state.person is { x, y, yaw }; they face (-sin yaw, -cos yaw), as the 3D view counts it. */
  const facing = (yaw) => ({ x: -Math.sin(yaw), y: -Math.cos(yaw) });
  const yawTo = (from, to) => Math.atan2(from.x - to.x, from.y - to.y);
  const personShown = () => !drafting && !linking && state.show.person !== false && !!state.person && state.elements.length > 0;
  const turnDot = () => { const s = toScreen(state.person), f = facing(state.person.yaw); return { x: s.x + f.x * 30, y: s.y + f.y * 30 }; };

  /* Far enough inside a room that a person standing there is clear of its walls. */
  const clearIn = (ring, q) => [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].every(([x, y]) => G.pointInPolygon({ x: q.x + x, y: q.y + y }, ring));
  /* Stand a few steps from what was last touched, in the same room, looking at it. */
  function standBy(p) {
    const shown = visible(), rooms = shown.filter((e) => e.type === 'room' && !e.zone).map((e) => ({ e, ring: M.outline(e) }));
    // touched on a wall counts as the room beside it, so that they never stand in the wall
    const holds = (r, q) => G.pointInPolygon(q, r) || G.pointInPolygon(G.add(q, G.mul(G.unit(G.sub(G.centroid(r), q)), 0.4)), r);
    const room = rooms.filter((r) => holds(r.ring, p)).sort((a, b) => G.polygonArea(a.ring) - G.polygonArea(b.ring))[0];
    let at = { x: p.x, y: p.y + 1.6 };
    if (room) {
      const middle = G.centroid(room.ring), away = G.dist(p, middle) > 0.3 ? G.unit(G.sub(middle, p)) : { x: 0, y: 1 };
      const ways = [away, { x: -away.x, y: -away.y }, { x: -away.y, y: away.x }, { x: away.y, y: -away.x }];
      const spots = [1.8, 1.4, 1, 0.6].flatMap((d) => ways.map((u) => G.add(p, G.mul(u, d))));
      const name = R.nameSpot(room.e, shown), offName = (q) => Math.abs(q.x - name.x) > 0.9 || Math.abs(q.y - name.y) > 0.7;
      // clear of the walls and of the room's name; in a small room, clear of the walls is enough
      at = spots.find((q) => clearIn(room.ring, q) && offName(q)) || spots.find((q) => clearIn(room.ring, q)) || middle;
    }
    state.person = { x: at.x, y: at.y, yaw: yawTo(at, p) };
  }
  function standAtStart() {
    const room = visible().find((e) => e.type === 'room' && !e.zone);
    const first = room || visible().find((e) => e.type !== 'image');
    if (first) standBy(M.center(first));
  }

  /* The first look into a room with nothing in it: from the corner with the longest view, looking across, so that the
     floor and two walls are seen and not one bare wall. */
  let personPlaced = false; // the person dragged the marker themselves: leave it where they put it
  function openFirstView() {
    if (personPlaced) return;
    const room = visible().find((e) => e.type === 'room' && !e.zone);
    if (!room) return;
    const ring = M.outline(room);
    if (visible().some((e) => e.type === 'furniture' && e.c && G.pointInPolygon(e.c, ring))) return;
    const middle = G.centroid(ring);
    const corners = ring.map((v) => G.add(v, G.mul(G.unit(G.sub(middle, v)), 0.9))).filter((q) => clearIn(ring, q));
    // the farthest from the middle; of equals, the nearest the bottom left, which looks up and right across the plan
    const at = corners.sort((a, b) => G.dist(b, middle) - G.dist(a, middle) || (b.y - b.x) - (a.y - a.x))[0];
    if (at) state.person = { x: at.x, y: at.y, yaw: yawTo(at, middle) };
  }

  const SEEN_3D = 'floorplan.3d-seen';
  let seen3d = (() => { try { return !!localStorage.getItem(SEEN_3D); } catch (e) { return false; } })();
  function drawPerson(px) {
    // a stroke becomes a room only after the pen has lifted: until 3D has been used, step into it once it exists
    if (!seen3d) {
      const rooms = visible().filter((e) => e.type === 'room' && !e.zone);
      if (rooms.length && !rooms.some((r) => clearIn(M.outline(r), state.person))) standAtStart();
    }
    const p = state.person, f = facing(p.yaw), side = { x: -f.y, y: f.x };
    const at = (along, across) => ({ x: p.x + (f.x * along + side.x * across) * px, y: p.y + (f.y * along + side.y * across) * px });
    const dot = (c, r, fill) => { ctx.beginPath(); ctx.arc(c.x, c.y, r * px, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.stroke(); };
    ctx.save();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2 * px;
    ctx.beginPath(); // what they can see
    ctx.moveTo(p.x, p.y);
    for (const across of [-22, 22]) { const q = at(46, across); ctx.lineTo(q.x, q.y); }
    ctx.closePath();
    ctx.fillStyle = 'rgba(122, 90, 62, 0.22)';
    ctx.fill();
    dot(p, 13, '#7a5a3e');
    dot(at(0, 0), 5.5, '#f1e6d8'); // head
    dot(at(30, 0), 6, '#7a5a3e'); // drag to turn them
    if (!seen3d) { // says what the marker is, until the 3D view has been opened once
      ctx.font = `${12 * px}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4 * px;
      ctx.strokeText('3D view starts here', p.x, p.y + 28 * px);
      ctx.fillStyle = '#5a4330';
      ctx.fillText('3D view starts here', p.x, p.y + 28 * px);
    }
    ctx.restore();
  }

  /* ---------- messages and popups ---------- */

  let sayTimer;
  function say(message) {
    if (edit3d) edit3d.say(message); // the 3D view covers the usual notice
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /* Keep a popup beside its anchor and inside the stage. */
  function place(el, world) {
    if (el.hidden || window.matchMedia('(max-width: 720px)').matches) {
      el.style.left = el.style.top = '';
      return;
    }
    const p = toScreen(world);
    const w = el.offsetWidth, h = el.offsetHeight;
    const x = Math.max(8, Math.min(stage.clientWidth - w - 8, p.x - w / 2));
    let y = p.y + 14;
    if (y + h > stage.clientHeight - 8) y = p.y - h - 14;
    el.style.left = `${x}px`;
    el.style.top = `${Math.max(8, y)}px`;
    el.style.setProperty('--origin', `${p.x - x}px ${y < p.y ? '100%' : '0'}`);
  }

  function placePopups() {
    if (pending) place(ask, pending.anchor);
    if (!chip.hidden && lastGuess) place(chip, lastGuess.anchor);
    if (!labelForm.hidden) place(labelForm, labelForm.anchor);
  }

  let chipTimer;
  function closeChip() {
    chip.hidden = true;
    clearTimeout(chipTimer);
  }

  function closePopups() {
    if (pending) { pending = null; ask.hidden = true; }
    closeChip();
    labelForm.hidden = true;
    $('empty').hidden = state.elements.length > 0;
    draw();
  }

  const anchorFor = (pts) => {
    const b = G.bbox(pts);
    return { x: b.cx, y: b.maxY };
  };

  /* ---------- recognition ---------- */

  /* wall: screen px that furniture catches from; grid: part of a square; ease: angle correction;
     hug: screen px from which a pushed wall catches on furniture. */
  const SNAPPING = {
    off: { wall: 0, least: 0, most: 0, grid: 0, ease: 0.35, corner: 0, hug: 0 },
    light: { wall: 4, least: 0.02, most: 0.06, grid: 0.1, ease: 1, corner: 4, hug: 4 },
    strong: { wall: 14, least: 0.08, most: 0.2, grid: 0.5, ease: 1, corner: 9, hug: 12 },
  };
  const snapFeel = () => SNAPPING[state.snapping] || SNAPPING.light;

  /* A sink asked for over a square outline takes that outline's shape. */
  function shaped(element, box) {
    if (window.Stairs.is(element)) return keepStair(element);
    if (!box || element.type !== 'sink' || element.style) return element;
    const side = (v) => G.roundTo(Math.min(1.8, Math.max(0.3, v)), 0.05);
    return { ...element, style: 'square', w: side(box.w), h: side(box.h), angle: 0, item: box.w < box.h * 1.2 && box.h < box.w * 1.2 ? 'Square sink' : 'Rectangular sink' };
  }

  /* A shape read as usual, with whatever was typed for a shape like it put first. */
  function readStroke(raw) {
    const result = recognize(raw, { elements: visible(), scale: view.scale, memory,
      step: state.snap, fine: Math.min(state.snap, state.units === 'ft' ? U.INCH : 0.05),
      pull: snapFeel().grid, ease: snapFeel().ease });
    if (!result || result.confident) return result;
    const past = memory.filter((m) => m.key.startsWith('say:') && m.shape === result.features.shape
      && Math.abs(m.size - result.features.size) <= Math.max(0.3, result.features.size * 0.35)).pop();
    const entry = past && L.find(past.key.slice(4));
    if (!entry) return result;
    const b = G.bbox(raw);
    const element = shaped({ id: M.uid(), ...L.make(entry, G.snapPoint({ x: b.cx, y: b.cy }, 0.05)) },
      result.features.shape === 'box' ? b : null);
    const mine = { key: past.key, label: `${entry.name}, as you told me`, elements: [element] };
    return { ...result, candidates: [mine, ...result.candidates] };
  }

  function remember(features, key) {
    memory.push({ shape: features.shape, size: features.size, room: features.room || '', key });
    if (memory.length > 300) memory.shift();
  }

  function addCandidate(candidate, base = state.elements) {
    let rest = base;
    // A hand-drawn door leaf becomes part of the door instead of a stray wall.
    for (const door of candidate.elements.filter((e) => e.type === 'door')) {
      const width = G.dist(door.a, door.b);
      const u = G.unit(G.sub(door.b, door.a));
      const tip = G.add(door.a, G.mul({ x: -u.y, y: u.x }, width * door.side));
      rest = rest.filter((e) => !(e.type === 'wall' && !e.label
        && Math.abs(G.dist(e.a, e.b) - width) < 0.35
        && G.projectOnSegment(e.a, door.a, tip).distance < 0.25
        && G.projectOnSegment(e.b, door.a, tip).distance < 0.25));
    }
    const walls = visible();
    return rest.concat(candidate.elements.map((e) => onActive({
      ...(e.type !== 'column' ? settle(e, walls) : e),
      id: M.uid() })));
  }

  function finishStroke(raw) {
    // an unanswered question keeps its stroke rather than losing it to this one
    if (pending) answer(pending.result.candidates.findIndex((c) => c.key === 'sketch'));
    if (!state.autocorrect) {
      if (G.pathLength(raw) * view.scale < 4) return;
      commit(state.elements.concat(onActive({ id: M.uid(), type: 'sketch', label: '', pts: G.simplify(raw, 1 / view.scale) })));
      return;
    }
    const result = readStroke(raw);
    if (!result) return;
    if (!result.confident) {
      openQuestion(result, raw);
      if (oneLetter([raw])) keepStrokes([raw], snapshot());
      return;
    }

    ghost = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : { pts: raw, start: performance.now() };
    apply(result, raw, 0);
  }

  /* Draw the chosen reading of a stroke and offer to name or change it. */
  function apply(result, raw, index) {
    const candidate = result.candidates[index];
    commit(addCandidate(candidate));
    lastGuess = { result, raw, after: snapshot(), anchor: anchorFor(raw), index,
      single: candidate.elements.length === 1 && candidate.key !== 'sketch'
        ? state.elements[state.elements.length - 1].id : null };
    showChip();
  }

  function showChip() {
    const { result, index } = lastGuess;
    const name = result.candidates[index].label;
    $('chip-text').textContent = result.remembered && index === 0 ? `${name}, as you usually mean` : name;
    $('chip-name').hidden = !lastGuess.single;
    chip.hidden = false;
    place(chip, lastGuess.anchor);
    clearTimeout(chipTimer);
    chipTimer = setTimeout(closeChip, 6000);
  }

  $('chip-name').addEventListener('click', () => {
    const el = lastGuess && byId(lastGuess.single);
    closeChip();
    if (!el) return;
    setTool('label');
    say('Write its name on it.');
  });

  /* "Not that" reopens the question for the last correction. */
  $('chip-change').addEventListener('click', () => {
    const guess = lastGuess;
    closeChip();
    if (!guess || guess.after !== snapshot()) return;
    undo();
    if (guess.redo) { guess.redo(); return; }
    openQuestion({ ...guess.result, question: 'What did you mean instead?' }, guess.raw);
  });

  function openQuestion(result, raw) {
    pending = { result, raw, anchor: anchorFor(raw), preview: 0 };
    $('ask-title').textContent = result.question;
    const list = $('ask-options');
    list.replaceChildren(...result.candidates.map((c, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      const key = document.createElement('kbd');
      key.textContent = i + 1;
      button.append(key, document.createTextNode(c.label));
      const preview = () => { if (pending) { pending.preview = i; draw(); } };
      button.addEventListener('pointerenter', preview);
      button.addEventListener('focus', preview);
      button.addEventListener('click', () => answer(i));
      return button;
    }));
    closeChip();
    $('ask-text').value = '';
    $('empty').hidden = true;
    ask.hidden = false;
    place(ask, pending.anchor);
    list.firstElementChild.focus({ preventScroll: true });
    draw();
    secondOpinion(pending);
  }

  /* Marks DeepSeek's pick without reordering, so buttons never move under the pointer. */
  async function secondOpinion(question) {
    const note = $('ask-ai');
    note.hidden = !window.AI.enabled() || !!question.result.pick; // handwriting is read here only
    if (note.hidden) return;
    if (!await window.AI.permit()) { note.hidden = true; showKeyState(); return; }
    if (pending !== question) return;
    note.textContent = 'Asking DeepSeek…';
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 15000);
    try {
      const { index, reason } = await window.AI.opinion({
        state: { ...state, elements: visible() }, raw: question.raw, result: question.result, signal: abort.signal,
      });
      if (pending !== question) return; // answered or dismissed meanwhile
      const button = $('ask-options').children[index];
      button.classList.add('suggested');
      // Enter should take the suggestion, unless the user has already moved to another choice
      if (document.activeElement === $('ask-options').firstElementChild) button.focus({ preventScroll: true });
      note.textContent = `DeepSeek suggests ${question.result.candidates[index].label.toLowerCase()}. ${reason}`;
      question.preview = index;
      draw();
    } catch (error) {
      if (pending !== question) return;
      note.textContent = error.name === 'AbortError' || error instanceof TypeError
        ? 'Could not reach DeepSeek.' : error.message;
    } finally {
      clearTimeout(timer);
      if (pending === question) place(ask, question.anchor);
    }
  }

  function answer(i) {
    if (!pending) return;
    const { result, raw } = pending;
    const candidate = result.candidates[i];
    if (!candidate) return;
    pending = null;
    ask.hidden = true;
    if (result.pick) { result.pick(i); return; }
    remember(result.features, candidate.key);
    apply(result, raw, i);
  }

  $('ask-discard').addEventListener('click', closePopups);

  /* None of the offers was right: take the person's own word for it, and learn it. */
  $('ask-other').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('ask-text').value.trim().toLowerCase().replace(/^(add\s+)?(an?\s+)?/, '');
    if (!pending || !name) return;
    const { result, raw } = pending;
    const strokes = result.strokes || [raw];
    const box = G.bbox(strokes.flat());
    const centre = { x: box.cx, y: box.cy };
    pending = null;
    ask.hidden = true;
    $('ask-text').blur();
    canvas.focus({ preventScroll: true });
    // words and drawings made of several strokes can be told apart later; one plain shape goes by its size
    const ink = (strokes.length > 1 || H.looksWritten(strokes)) && H.describe(strokes);
    if (ink) learn(name, ink);
    else if (result.features) remember(result.features, `say:${name}`);
    if (name === 'room') commit(state.elements.concat(onActive({ id: M.uid(), type: 'room', label: '',
      pts: G.rectCorners(centre, box.w, box.h, 0).map((p) => G.snapPoint(p, state.snap)) })));
    else useWord(name, centre, result.features && result.features.shape === 'box' ? box : null);
    say(L.find(name) || H.ROOM_WORDS.includes(name) ? `Got it: ${name}. I will remember that.` : `Added the label “${name}”.`);
  });
  $('ask-words').append(...L.ITEMS.filter((i) => !L.retired(i)).map((i) => Object.assign(document.createElement('option'), { value: i.name.toLowerCase() })));

  /* ---------- labels ---------- */

  function openLabel(target, anchor) {
    closeChip();
    labelForm.target = target.id || null;
    labelForm.anchor = anchor;
    labelInput.value = target.type === 'text' ? target.text : target.label || '';
    $('label-title').textContent = `Name this ${M.TYPE_NAMES[target.type].toLowerCase()}`;
    labelForm.hidden = false;
    place(labelForm, anchor);
    labelInput.focus({ preventScroll: true });
    labelInput.select();
  }

  function submitLabel() {
    if (labelForm.hidden) return;
    labelForm.hidden = true;
    const value = labelInput.value.trim();
    const el = labelForm.target && byId(labelForm.target);
    if (el) {
      if (el.type === 'text' && !value) { commit(state.elements.filter((e) => e !== el)); return; }
      const next = M.applyLabel(el, value);
      if (next.type !== el.type) say(`Got it, that is a ${M.TYPE_NAMES[next.type].toLowerCase()}.`);
      if (JSON.stringify(next) !== JSON.stringify(el)) replaceElement(el.id, next);
    }
  }

  labelForm.addEventListener('submit', (e) => { e.preventDefault(); submitLabel(); canvas.focus(); });
  $('label-cancel').addEventListener('click', () => { labelForm.hidden = true; });

  /* ---------- selection panel ---------- */

  const chosen = () => state.elements.filter((e) => selected.has(e.id));
  const exactDegrees = (radians) => (((radians * 180) / Math.PI) % 360 + 360) % 360;
  // to a hundredth, without noughts that say nothing: 90, not 90.00
  const degrees = (radians) => Number(exactDegrees(radians).toFixed(2)) % 360;
  const angleOfElement = (el) => (el.a ? Math.atan2(el.b.y - el.a.y, el.b.x - el.a.x) : el.angle);

  /* The wall of the selected room that was touched last. */
  function pickedWall() {
    const el = only();
    if (!el || !wallPick || wallPick.id !== el.id) return null;
    if (el.type !== 'room' || wallPick.index >= el.pts.length) return null;
    return { el, index: wallPick.index, line: M.wallLine(el, wallPick.index) };
  }

  const sizeHint = () => (state.units === 'ft' ? 'Type a size such as 12\' 6 1/2".' : 'Type a size such as 3.25 or 325 cm.');

  /* A single free wall that is the only thing selected, with its three lengths. */
  function freeWall() {
    const el = only();
    if (!el || el.type !== 'wall') return null;
    const now = W.freeLengths(el, state.elements, state.wallThickness);
    return { el, now, extra: { inside: now.inside - now.centre, outside: now.outside - now.centre, centre: 0 } };
  }
  const wallTarget = () => pickedWall() || freeWall();

  const thickTargets = () => chosen().filter((e) => ['wall', 'room', 'curve'].includes(e.type) && !e.zone);

  /* The thickness shown in the panel: the shared one, or null when they differ. */
  function thicknessShown() {
    const picked = pickedWall();
    const all = picked ? [picked.line[0].t] : thickTargets().flatMap((e) => (e.type === 'room' ? e.pts.map((p) => p.t) : [e.thick]));
    const values = new Set(all.map((t) => (t || state.wallThickness).toFixed(5)));
    return values.size === 1 ? Number([...values][0]) : null;
  }

  function setThickness(value, wholeRoom) {
    const picked = pickedWall();
    const el = only();
    const edge = wholeRoom ? null : picked ? { id: picked.el.id, index: picked.index }
      : el && el.type === 'wall' ? { id: el.id, index: 0 } : null;
    commit(W.setThickness(state.elements, thickTargets().map((e) => e.id), value, edge));
    refreshInspector();
  }

  /* What the chosen wall, or every chosen wall, is made of. */
  function refreshBuild() {
    const picked = pickedWall();
    const all = picked ? [picked.line[0].build] : thickTargets().flatMap((e) => (e.type === 'room' ? e.pts.map((p) => p.build) : [e.build]));
    const values = new Set(all.map((b) => b || ''));
    $('sel-build').value = values.size === 1 ? [...values][0] : 'mixed';
    const highs = new Set((picked ? [picked.line[0].high] : thickTargets().flatMap((e) => (e.type === 'room' ? e.pts.map((p) => p.high) : [e.high]))).map((h) => h || 0));
    const high = highs.size === 1 ? [...highs][0] : null, low = /^half/.test($('sel-build').value);
    $('sel-high-name').textContent = low ? 'Height of the solid part' : 'Wall height';
    $('sel-high').value = high ? lengthText(high) : '';
    $('sel-high').placeholder = high === null ? 'Mixed' : low ? lengthText(1.0668) : 'Up to the ceiling';
    $('sel-build-name').textContent = picked || !thickTargets().some((e) => e.type === 'room') ? 'Made of' : 'All its walls are made of';
  }

  function setBuild(value) {
    const picked = pickedWall(), el = only();
    // taking a wall away is the same as erasing it, shared copies and all
    if (value === 'open' && picked) { deleteWall(picked); return; }
    if (value === 'open' && el && el.type === 'wall') { deleteSelected(); return; }
    const edge = picked ? { id: picked.el.id, index: picked.index } : el && el.type === 'wall' ? { id: el.id, index: 0 } : null;
    commit(W.setBuild(state.elements, thickTargets().map((e) => e.id), value, edge));
    refreshInspector();
  }

  function setHigh(typed) {
    const text = typed.trim(), value = text ? U.parseLength(text, state.units) : 0;
    if (text && !(value >= 0.2 && value <= 8)) { say('Type a wall height such as 42" or 3\' 6".'); return refreshInspector(); }
    const picked = pickedWall(), el = only();
    const edge = picked ? { id: picked.el.id, index: picked.index } : el && el.type === 'wall' ? { id: el.id, index: 0 } : null;
    commit(W.setHigh(state.elements, thickTargets().map((e) => e.id), value, edge));
    refreshInspector();
  }

  function refreshThickness() {
    const targets = thickTargets();
    $('sel-thick-row').hidden = !targets.length;
    if (!targets.length) return;
    const picked = pickedWall(), room = targets.length === 1 && targets[0].type === 'room';
    $('sel-thick-name').textContent = picked ? 'This wall’s thickness' : room ? 'Thickness of all its walls' : 'Wall thickness';
    const value = thicknessShown();
    $('sel-thick').value = value ? U.formatThickness(value, state.units) : '';
    $('sel-thick').placeholder = value ? '' : 'Mixed';
    $('sel-thick-all').hidden = !picked;
    refreshBuild();
    $('sel-thick-choices').replaceChildren(...U.THICKNESS[state.units].map((t) => {
      const b = control('button', { type: 'button', textContent: U.formatThickness(t, state.units) });
      b.setAttribute('aria-pressed', String(!!value && Math.abs(value - t) < 1e-4));
      b.addEventListener('click', () => setThickness(t));
      return b;
    }));
  }

  /* Open-plan areas: parts of a room with a name, a size, flooring and a ceiling of their own, and no walls. */
  function refreshArea(el) {
    $('sel-zone-row').hidden = !el;
    if (!el) return;
    $('sel-zone').checked = !!el.zone;
    $('sel-zone-add').hidden = !!el.zone;
    $('sel-zone').parentElement.hidden = !!el.space;
    $('sel-zone-fields').hidden = !el.zone;
    $('sel-double-row').hidden = !!el.zone;
    if (!el.zone) return;
    for (const id of ['sel-zone-w', 'sel-zone-h']) $(id).parentElement.hidden = !!el.space; // the walls set its size
    const box = G.bbox(el.pts);
    $('sel-zone-w').value = lengthText(box.w);
    $('sel-zone-h').value = lengthText(box.h);
    $('sel-transition').value = el.transition || '';
    $('sel-zone-facts').textContent = `${U.formatArea(G.polygonArea(M.outline(el)), state.units)} of floor.`;
  }
  $('sel-zone').addEventListener('change', (e) => {
    updateSelected((el) => {
      const { zone, transition, ...rest } = el;
      if (!e.target.checked) return rest;
      const { double, ...open } = rest;
      return { ...open, zone: true };
    });
    refreshInspector();
  });
  $('sel-zone-add').addEventListener('click', () => {
    const room = only();
    if (!room || room.type !== 'room') return;
    // half of the room's floor to start with, the free half if there is one; drag its edges or type its size
    const inner = G.bbox(W.faces(M.ring(room), state.wallThickness).inner.flat());
    const mid = inner.minX + (inner.maxX - inner.minX) / 2;
    const taken = state.elements.some((e) => e.zone && G.pointInPolygon({ x: (inner.minX + mid) / 2, y: (inner.minY + inner.maxY) / 2 }, e.pts));
    const [left, right] = taken ? [mid, inner.maxX] : [inner.minX, mid];
    const pts = [{ x: left, y: inner.minY }, { x: right, y: inner.minY }, { x: right, y: inner.maxY }, { x: left, y: inner.maxY }];
    const area = { id: M.uid(), type: 'room', zone: true, label: '', pts, layer: room.layer };
    commit(state.elements.concat(area));
    setTool('select');
    select([area]);
    refreshInspector();
    draw();
    openLabel(area, M.center(area));
    say('Space added. Name it, then drag its edges or type its size.');
  });
  for (const [id, axis] of [['sel-zone-w', 'x'], ['sel-zone-h', 'y']]) {
    $(id).addEventListener('change', (e) => {
      const value = U.parseLength(e.target.value.trim(), state.units);
      if (!(value >= 0.3 && value <= 60)) { say(state.units === 'ft' ? 'Type a size such as 9\' or 12\' 6".' : 'Type a size such as 2.7 or 270 cm.'); refreshInspector(); return; }
      updateSelected((el) => { // stretched from its top or left edge
        const box = G.bbox(el.pts), from = axis === 'x' ? box.minX : box.minY, now = axis === 'x' ? box.w : box.h;
        return { ...el, pts: el.pts.map((p) => ({ ...p, [axis]: from + ((p[axis] - from) * value) / now })) };
      });
      refreshInspector();
    });
  }
  $('sel-transition').addEventListener('change', (e) => updateSelected((el) => {
    const { transition, ...rest } = el;
    return e.target.value ? { ...rest, transition: e.target.value } : rest;
  }));

  /* Width and depth of the selected room or walls: wall centres, inside and outside. */
  function sizesOf(shapes) {
    if (shapes.length === 1 && shapes[0].type === 'room') return W.roomSizes(M.ring(shapes[0]), shapes[0].zone ? 0 : state.wallThickness, shapes[0].pts);
    const size = E.sizeOf(shapes);
    const t = shapes.reduce((sum, e) => sum + (e.thick || state.wallThickness), 0) / shapes.length;
    return { centre: size, inside: { w: size.w - t, h: size.h - t }, outside: { w: size.w + t, h: size.h + t } };
  }

  /* ---------- the staircase's picture buttons ---------- */
  const SIDE_CHOICES = [['rail', 'Railing'], ['wallrail', 'Wall and handrail'], ['wall', 'Wall only'], ['open', 'Open']];
  const RUNNERS = [['', 'None'], ['#d8cebd', 'Oatmeal'], ['#b9ab97', 'Jute'], ['#7f8a72', 'Sage'], ['#9b5f48', 'Terracotta'], ['#3f4a5c', 'Navy'], ['#3b3835', 'Charcoal']];
  // little side views, drawn as paths
  const SIDE_ICONS = { rail: 'M4 8h28M7 8v16M15 8v16M23 8v16M30 8v16M3 24h30', wallrail: 'M24 3h8v22h-8zM6 18l14-9M9 16v3M18 10v3', wall: 'M22 3h9v22h-9zM4 25h18', open: 'M4 25h8v-6h8v-6h8V7h4' };
  const RAIL_ICONS = { spindles: 'M4 6h28M7 6v18M13 6v18M18 6v18M23 6v18M29 6v18M3 24h30', wood: 'M4 6h28M7 6h3v18H7zM16 6h3v18h-3zM26 6h3v18h-3zM3 24h30',
    glass: 'M4 6h28M7 10h10v12H7zM20 10h10v12H20zM3 24h30', cable: 'M5 5v20M31 5v20M5 7h26M5 12h26M5 16h26M5 20h26', slats: 'M7 2v24M13 2v24M19 2v24M25 2v24M31 2v24',
    bars: 'M5 4v22M31 4v22M3 7h30M5 12h26M5 17h26M5 22h26', solid: 'M4 8h28v17H4zM4 6h28', handrail: 'M4 8h28M6 4v21M30 4v21M3 25h30' };
  const UNDER_ICONS = { drywall: 'M4 25v-4h8v-6h8V9h8V4h6v7L11 25z', sides: 'M4 25v-4h8v-6h8V9h8V4h6M4 25l30-21', closed: 'M4 25h28V4h-6v7h-7v6h-8v4H4z', spine: 'M4 20h8v-6h8V8h10M8 25L28 11', float: 'M4 23h9M13 17h9M22 11h9' };
  function picks(id, list, current, choose, icons, swatches) {
    $(id).replaceChildren(...list.map(([value, name]) => {
      const button = control('button', { type: 'button', title: name });
      button.setAttribute('aria-pressed', String(value === current));
      if (swatches) { const chip = control('i', {}); chip.style.background = value || 'linear-gradient(135deg, #fff 46%, #b3261e 47% 53%, #fff 54%)'; button.append(chip); }
      else if (icons) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS(svg.namespaceURI, 'path');
        svg.setAttribute('viewBox', '0 0 36 28'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', icons[value]);
        svg.append(path); button.append(svg);
      }
      button.append(control('span', { textContent: name }));
      button.addEventListener('click', () => choose(value));
      return button;
    }));
  }
  /* One side of a staircase: a railing, a wall with or without a handrail, or nothing. */
  function setSide(side, value) {
    updateSelected((el) => {
      const o = window.Stairs.options(el), other = side === 'left' ? 'right' : 'left';
      const join = (now, on) => {
        const theirs = now === 'both' || now === other;
        return on && theirs ? 'both' : on ? side : theirs ? other : 'none';
      };
      return { ...el, stair: { ...el.stair, rail: join(o.rail, value === 'rail' || value === 'wallrail'), walls: join(o.walls, value === 'wall' || value === 'wallrail') } };
    });
    refreshInspector();
  }

  /* A staircase's own settings, and what they come to: each riser's height and each tread's depth. */
  function refreshStairs(el) {
    const St = window.Stairs, stair = !!el && St.is(el);
    $('sel-stair-row').hidden = !stair;
    $('sec-stairs').hidden = !stair;
    if (!stair) return;
    St.setCeiling(climb(), drop());
    const plan = St.layout(el), o = plan.o, form = plan.kind;
    $('stair-stack-under').hidden = o.down;
    $('stair-stack-over').textContent = o.down ? 'Add stairs going up over these' : 'Add matching stairs over these';
    $('stair-stack-note').textContent = o.down ? 'Same shape, same spot, climbing from this floor to the one above.'
      : 'Same shape, same spot, one floor down or up. A floor that is missing is added for you.';
    const size = (m) => (state.units === 'ft' ? `${(m / 0.0254).toFixed(1)} in` : `${(m * 100).toFixed(1)} cm`);
    const off = window.Checks.reachFault(el, el.stair && el.stair.down ? drop() : climb(), lengthText);
    const hard = [...St.faults(plan), ...(off ? [`These stairs are ${off}`] : [])].map((f) => ` ${f}`).join('');
    $('sel-stair-facts').textContent = hard ? hard.trim() : `Meets Alberta code: ${plan.risers} steps, each ${size(plan.rise)} high and ${size(St.depthOf(plan) || plan.going)} deep.`;
    $('sel-stair-facts').classList.toggle('bad', !!hard);
    const flag = (id, bad) => $(id).closest('.m').classList.toggle('bad', !!bad), deep = St.depthOf(plan) || plan.going;
    flag('stair-rise', plan.rise > St.CODE.rise + 1e-4 || plan.rise < St.CODE.riseMin - 1e-4);
    flag('stair-depth', form !== 'curved' && form !== 'spiral' && (deep < St.CODE.tread - 1e-4 || deep > St.CODE.treadMax + 1e-4));
    flag('stair-width', o.width && o.width < St.CODE.width - 1e-4);
    $('stair-footprint').textContent = `${U.formatLength(el.w, state.units, state.precision)} × ${U.formatLength(el.h, state.units, state.precision)}`;
    $('stair-steps').value = o.steps || '';
    $('stair-climb').value = el.tall > 0 ? lengthText(el.tall) : '';
    const depth = St.depthOf(plan), turns = form === 'curved' || form === 'spiral';
    const small = (m) => (state.units === 'ft' ? `${Number((m / 0.0254).toFixed(2))}"` : `${Number((m * 100).toFixed(1))} cm`);
    $('stair-rise').value = small(plan.rise);
    $('stair-depth-row').hidden = turns;
    $('stair-depth').value = turns ? '' : small(depth);
    // the general height box says the same thing as "Height it climbs"
    $('sel-tall-row').hidden = true;
    $('sel-info').hidden = true;
    const turn = St.turning(el);
    $('stair-split-row').hidden = !turn;
    if (turn) $('stair-split').value = turn.before;
    const dims = St.dims(el);
    $('stair-width-row').hidden = form === 'spiral';
    $('stair-width').value = dims.width ? lengthText(dims.width) : '';
    [0, 1].forEach((i) => {
      const run = dims.runs[i];
      $(`stair-run${i}-row`).hidden = !run;
      if (!run) return;
      $(`stair-run${i}-name`).textContent = run.name;
      $(`stair-run${i}`).value = lengthText(run.length);
    });
    // mirrored, the climber's left and right change places
    const has = (choice, side) => choice === 'both' || choice === side;
    const sideOf = (mine) => (el.flip ? (mine === 'left' ? 'right' : 'left') : mine);
    let railed = false;
    for (const mine of ['left', 'right']) {
      const side = sideOf(mine), wall = has(o.walls, side), rail = has(o.rail, side);
      const now = wall ? (rail ? 'wallrail' : 'wall') : rail ? 'rail' : 'open';
      railed = railed || now === 'rail';
      picks(`stair-${mine}`, SIDE_CHOICES, now, (value) => setSide(side, value), SIDE_ICONS);
      $(`stair-${mine}-row`).hidden = form === 'spiral' && mine === 'left';
    }
    picks('stair-style', St.RAIL_STYLES, o.style, (value) => setStair('style', value), RAIL_ICONS);
    $('stair-style-row').hidden = !railed;
    picks('stair-under', St.UNDER, o.under, (value) => setStair('under', value), UNDER_ICONS);
    for (const mine of ['left', 'right']) {
      const side = sideOf(mine);
      $(`stair-${mine}-below-row`).hidden = o.under === 'closed' || has(o.walls, side);
      $(`stair-${mine}-below`).checked = has(o.below, side);
      $(`stair-${mine}-below`).onchange = (e) => {
        const theirs = has(o.below, side === 'left' ? 'right' : 'left'), other = side === 'left' ? 'right' : 'left';
        setStair('below', e.target.checked ? (theirs ? 'both' : side) : theirs ? other : 'none');
      };
    }
    for (const mine of ['left', 'right']) { // a doorway, wherever this side has a wall
      const side = sideOf(mine), walled = has(o.walls, side) || (o.under !== 'closed' && has(o.below, side));
      $(`stair-${mine}-door-row`).hidden = !walled || form === 'spiral';
      $(`stair-${mine}-door`).value = o.doorway[side];
      $(`stair-${mine}-door-at`).value = o.doorAt[side] ? lengthText(o.doorAt[side]) : '';
      $(`stair-${mine}-door-at`).closest('label').hidden = !o.doorway[side];
      const door = walled ? St.doorway(plan, side) : null;
      $(`stair-${mine}-door-note`).textContent = door && door.short ? 'This wall is too short or too low for a doorway.'
        : door ? `The doorway is ${lengthText(door.h)} high${door.h < 1.98 ? ', as much as the slope allows: a cupboard door' : ''}.` : '';
      $(`stair-${mine}-door`).onchange = (e) => setStair('doorway', { ...o.doorway, [side]: e.target.value });
      $(`stair-${mine}-door-at`).onchange = (e) => {
        const value = e.target.value.trim() ? U.parseLength(e.target.value.trim(), state.units) : 0;
        setStair('doorAt', { ...o.doorAt, [side]: value > 0 ? value : 0 });
      };
    }
    $('stair-guard').checked = o.guard;
    $('stair-guard').onchange = (e) => setStair('guard', e.target.checked || undefined);
    picks('stair-runner', RUNNERS, o.runner, (value) => setStair('runner', value || undefined), null, true);
    const open = o.under === 'spine' || o.under === 'float';
    $('stair-risers-row').hidden = open;
    $('stair-risers').checked = P.on(el, 'risers');
    $('stair-nosing').checked = o.nosing;
    $('stair-down-row').hidden = form === 't';
    $('stair-goes-up').setAttribute('aria-pressed', String(!o.down));
    $('stair-goes-down').setAttribute('aria-pressed', String(o.down));
    $('stair-better').hidden = o.down;
    $('stair-tools').hidden = o.down;
    $('stair-margin').value = String((el.stair && el.stair.margin) || 0);
    $('stair-restore').hidden = !el.original;
    refreshOverlayPicks();
    // layouts worked out for the stair as it was are no use once it changes
    if (foundFor !== JSON.stringify(el)) clearLayouts();
    suggestStairs(el);
  }

  /* ---------- better layouts for a stair ---------- */

  let foundFor = '';
  function clearLayouts() {
    foundFor = '';
    $('stair-found').textContent = '';
    $('stair-options').replaceChildren();
  }
  $('stair-mode').replaceChildren(...window.StairOpt.MODES.map(([value, name]) => new Option(name, value)));
  const LOCKS = ['steps', 'tread', 'kind', 'hand', 'foot', 'size', 'top', 'footWay', 'topWay'];
  const kept = () => Object.fromEntries(LOCKS.map((k) => [k, $(`stair-keep-${k}`).checked]));
  for (const id of ['stair-mode', 'stair-move', 'stair-pref-tread', 'stair-pref-rise', ...LOCKS.map((k) => `stair-keep-${k}`)]) $(id).addEventListener('change', () => { if (foundFor) findLayouts(); });
  $('stair-margin').addEventListener('change', () => { const v = +$('stair-margin').value; setStair('margin', v || undefined); });
  const AUTO_KEY = 'floorplan.stairauto.v1';
  let autoLayouts = localStorage.getItem(AUTO_KEY) !== 'off';
  $('stair-auto').checked = autoLayouts;
  $('stair-auto').addEventListener('change', () => { autoLayouts = $('stair-auto').checked; localStorage.setItem(AUTO_KEY, autoLayouts ? 'on' : 'off'); });
  $('stair-restore').addEventListener('click', () => {
    const el = only();
    if (!el || !el.original) return;
    const { original, ...rest } = el;
    updateSelected(() => ({ ...rest, ...original }));
    refreshInspector();
    say('Back to the original layout.');
  });

  /* The floor the stair climbs to: how far up it is and how thick. */
  function stairSpan(el) {
    const floors = floorsNow(), i = Math.max(0, floors.findIndex((f) => f.id === (state.floor || Fl.GROUND)));
    return { above: floors[i + 1], climb: el.tall > 0 ? el.tall : climb(), slab: floors[i + 1] ? Fl.slabOf(floors[i + 1]) : Fl.SLAB.upper };
  }

  function layoutName(m) {
    const kinds = { straight: 'Straight', l: 'L with a landing', winder: 'L with winder steps', u: 'U with a landing', uwinder: 'U with winder steps' };
    const turn = m.footWay.x * m.topWay.y - m.footWay.y * m.topWay.x;
    const hand = m.plan.kind === 'straight' ? '' : /^u/.test(m.plan.kind) ? '' : turn > 0 ? ', turns right' : ', turns left';
    return `${kinds[m.plan.kind] || m.plan.kind}${hand}`;
  }

  const floorArea = (m2) => U.formatArea(m2, state.units);

  /* A small plan of one layout: its steps, the floor that can go over them, and the present stair dashed. */
  function layoutSketch(m, now) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const all = [...now.polys, ...m.polys].flat(), xs = all.map((p) => p.x), ys = all.map((p) => p.y), pad = 0.15;
    const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
    svg.setAttribute('viewBox', `${x} ${y} ${Math.max(...xs) - x + pad} ${Math.max(...ys) - y + pad}`);
    svg.setAttribute('aria-hidden', 'true');
    const shape = (pts, name) => {
      const poly = document.createElementNS(NS, 'polygon');
      poly.setAttribute('points', pts.map((p) => `${p.x},${p.y}`).join(' '));
      poly.setAttribute('class', name);
      svg.append(poly);
    };
    if (m.cover) shape(window.Stairs.floorShape(m.cover), 'over');
    for (const p of now.polys) shape(p, 'was');
    for (const p of m.polys) shape(p, 'step');
    // an arrow's tail at the foot, so the way up can be read
    const dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('cx', m.foot.x); dot.setAttribute('cy', m.foot.y); dot.setAttribute('r', 0.09);
    svg.append(dot);
    return svg;
  }

  const sq = (m2) => (state.units === 'ft' ? `${(m2 / 0.09290304).toFixed(1)} sq ft` : `${m2.toFixed(2)} m²`);
  const inches = (v) => (state.units === 'ft' ? `${(v / 0.0254).toFixed(2)}"` : `${(v * 100).toFixed(1)} cm`);

  /* One layout: what it gains and costs, a small plan of it, and its figures. With no `choose` it cannot be taken. */
  function layoutCard(m, now, choose, title) {
    const card = document.createElement('li');
    const add = (tag, text, name) => { const n = document.createElement(tag); n.textContent = text; if (name) n.className = name; card.append(n); return n; };
    add('strong', title || layoutName(m));
    if (m !== now) {
      if (m.reason) add('em', `Would not work: ${m.reason}.`, 'bad');
      else {
        add('em', m.benefits.length ? `Better: ${m.benefits.join(', ')}.` : 'No real gain over your stairs.');
        if (m.costs.length) add('p', `Costs: ${m.costs.join(', ')}.`, 'cost');
      }
    }
    card.append(layoutSketch(m, now));
    const list = document.createElement('dl');
    const row = (name, value) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = name; d.textContent = value; list.append(t, d); };
    row('Floor over the stairs', sq(m.floor));
    row('Opening left upstairs', sq(m.opening));
    row('Floor taken downstairs', sq(m.footprint));
    row('Steps', `${m.plan.risers}, ${inches(m.plan.rise)} high, ${inches(m.going)} deep`);
    if (m.el && m.el.stair && m.el.stair.split != null && ['l', 'winder'].includes(m.plan.kind)) row('Treads below the turn', m.el.stair.split || 'None, turns at the foot');
    row('Lowest headroom under floor', lengthText(m.headroom));
    const climbing = m.label || window.StairOpt.comfortOf(m);
    row('Climbing', `${climbing.label}, ${climbing.slope}° slope${m.winders ? ', winders' : ''}`);
    card.append(list);
    if (choose) {
      const use = add('button', 'Preview on the plan');
      use.type = 'button';
      use.addEventListener('click', choose);
    }
    return card;
  }

  const blocksThings = (e) => window.Checks.stands(e, itemName(e), (L.match(e) || {}).group || '');

  /* Everything the optimizer needs to know about where stair `el` stands, on its floor and those around it. */
  function searchGround(el) {
    const floors = floorsNow(), i = Math.max(0, floors.findIndex((f) => f.id === (state.floor || Fl.GROUND)));
    const span = stairSpan(el), ground = {
      elements: visible(), above: floors[i + 1] ? floors[i + 1].elements : [], climb: span.climb, slab: span.slab,
      usual: state.wallThickness, blocks: blocksThings,
    };
    // a stair coming up from the floor below must go on working under this one
    if (i > 0) {
      const P = window.StairPlan, O = window.StairOpt;
      const under = floors[i - 1].elements.filter((e) => e.c && window.Stairs.is(e) && !(e.stair && e.stair.down)).map((e) => {
        const ctx = P.span(floors, i - 1, e), m = { ...O.measure(e, ctx), el: e };
        return { ctx, m };
      });
      const mine = O.measure(el, span), fine = under.filter((u) => P.stacks(u.m, mine, u.ctx));
      if (fine.length) ground.also = (m) => (fine.every((u) => P.stacks(u.m, m, u.ctx)) ? '' : 'would get in the way of the stairs from the floor below');
    }
    return ground;
  }

  const stairWants = () => ({ tread: +$('stair-pref-tread').value * 0.0254, rise: +$('stair-pref-rise').value * 0.0254 });
  const maxMove = () => ($('stair-move').value === 'any' ? Infinity : +$('stair-move').value * 0.0254);

  let showingAll = false;
  function findLayouts() {
    const el = only();
    if (!el || !window.Stairs.is(el)) return;
    window.Stairs.setCeiling(climb(), drop());
    const out = window.StairOpt.optimize(el, { ...searchGround(el), mode: $('stair-mode').value, keep: kept(), maxMove: maxMove(), prefs: stairWants() });
    foundFor = JSON.stringify(el);
    $('stair-found').textContent = out.now ? (out.why || `${out.options.length} worth looking at, next to your own.`) + ' A rough check from the drawing: joists, beams and ducts are not included.' : out.why;
    if (!out.now) { $('stair-options').replaceChildren(); return; }
    const cards = () => {
      const list = [layoutCard(out.now, out.now, null, `Your stairs now${out.optimized ? ': already the best practical layout' : ''}`)];
      for (const m of out.options) list.push(layoutCard(m, out.now, () => startPreview(m, out.now)));
      const rest = [...out.others, ...out.refused];
      if (showingAll) for (const m of rest) list.push(layoutCard(m, out.now, m.reason ? () => startPreview(m, out.now) : () => startPreview(m, out.now)));
      if (rest.length) {
        const li = document.createElement('li'), button = control('button', { type: 'button', textContent: showingAll ? 'Hide the other alternatives' : `Show all alternatives (${rest.length} more)` });
        button.addEventListener('click', () => { showingAll = !showingAll; cards(); });
        li.append(button);
        list.push(li);
      }
      $('stair-options').replaceChildren(...list);
    };
    cards();
  }
  $('stair-find').addEventListener('click', findLayouts);

  /* ---------- previewing a layout on the plan ---------- */

  let preview = null; // { stairId, floorId, m, now, build, spec }
  function startPreview(m, now, build = false, spec = undefined) {
    const el = only() || byId(preview && preview.stairId);
    if (!el) return;
    preview = { stairId: el.id, floorId: state.floor || Fl.GROUND, m, now, build, spec };
    if ($('stair-build').open) $('stair-build').close();
    selected.clear();
    refreshInspector();
    showPreviewBar();
    draw();
  }
  function showPreviewBar() {
    $('preview-bar').hidden = !preview;
    if (!preview) return;
    const here = (state.floor || Fl.GROUND) === preview.floorId;
    $('preview-text').textContent = preview.m.reason ? `As the plan is, this ${preview.m.reason}. Red marks show where. Apply it anyway if you will move what is in the way.`
      : `${layoutName(preview.m)}. Dashed: your stairs. Green: floor over them. Red: left open. Yellow: room to get on. Dot: lowest headroom.`;
    $('preview-apply').textContent = preview.m.reason ? 'Apply anyway' : 'Apply';
    $('preview-floor').textContent = here ? 'Look upstairs' : 'Look at the stairs’ floor';
    $('preview-floor').hidden = floorsNow().length < 2;
  }
  function endPreview() {
    if (!preview) return;
    if ((state.floor || Fl.GROUND) !== preview.floorId) goFloor(Fl.switchTo(state, preview.floorId, wallHeight()));
    preview = null;
    showPreviewBar();
    renderFloors();
    draw();
  }
  $('preview-cancel').addEventListener('click', endPreview);
  $('preview-floor').addEventListener('click', () => {
    const floors = floorsNow(), i = floors.findIndex((f) => f.id === preview.floorId);
    const to = (state.floor || Fl.GROUND) === preview.floorId ? floors[i + 1] : floors[i];
    if (!to) { say('There is no floor above yet. It is added when the floor is built.'); return; }
    goFloor(Fl.switchTo(state, to.id, wallHeight()));
    renderFloors();
    showPreviewBar();
    draw();
  });
  $('preview-apply').addEventListener('click', () => {
    const p = preview;
    if ((state.floor || Fl.GROUND) !== p.floorId) goFloor(Fl.switchTo(state, p.floorId, wallHeight()));
    preview = null;
    showPreviewBar();
    const el = byId(p.stairId);
    if (!el) return;
    select([el]);
    useLayout(p.m, p.build, p.spec);
  });
  /* The plan's floors as they would be with the previewed layout taken, for the 3D view. */
  function previewFloors() {
    const floors = floorsNow().map((f) => ({ ...f })), i = floors.findIndex((f) => f.id === preview.floorId);
    const old = floors[i].elements.find((e) => e.id === preview.stairId);
    const next = { ...preview.m.el, id: old.id, layer: old.layer };
    floors[i].elements = floors[i].elements.map((e) => (e.id === old.id ? next : e));
    if (floors[i + 1]) floors[i + 1].elements = floorOver(next, floorRect(next, preview.spec), floors[i + 1].elements, floors[i + 1].active, preview.spec).elements;
    return floors;
  }
  function paintPreview() {
    if (!preview || $('preview-bar').hidden) return;
    const { m, now } = preview, px = 1 / view.scale;
    const path = (pts) => { ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };
    const fill = (pts, colour, alpha) => { path(pts); ctx.globalAlpha = alpha; ctx.fillStyle = colour; ctx.fill(); ctx.globalAlpha = 1; };
    const rect = floorRect(m.el, preview.spec);
    ctx.save();
    for (const [k, poly] of m.polys.entries()) if (m.plan.steps[k].k < m.plan.risers) fill(poly, '#b3402f', 0.4);
    if (rect) fill(window.Stairs.floorShape(rect), '#4f8a5b', 0.85);
    fill(window.StairOpt.approach(m), '#d9a520', 0.45);
    ctx.lineWidth = 2 * px;
    ctx.strokeStyle = '#222';
    for (const poly of m.polys) { path(poly); ctx.stroke(); }
    ctx.setLineDash([6 * px, 5 * px]);
    for (const poly of now.polys) { path(poly); ctx.stroke(); }
    ctx.setLineDash([]);
    // walls, doors and things it runs into
    if (m.reason) {
      for (const el of state.elements) {
        const box = el.c && el.type !== 'room' && el.id !== preview.stairId ? M.outline(el) : null;
        if (box && m.polys.some((p) => window.Stairs.shared(box, p) > 0.01)) { fill(box, '#b3402f', 0.6); ctx.strokeStyle = '#b3402f'; path(box); ctx.stroke(); }
      }
    }
    const dot = (p, label, colour) => {
      ctx.beginPath(); ctx.arc(p.x, p.y, 6 * px, 0, Math.PI * 2); ctx.fillStyle = colour; ctx.fill();
      ctx.font = `600 ${13 * px}px system-ui, sans-serif`; ctx.fillStyle = '#222'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * px;
      ctx.strokeText(label, p.x + 9 * px, p.y - 7 * px); ctx.fillText(label, p.x + 9 * px, p.y - 7 * px);
    };
    dot(m.foot, 'Bottom', '#222');
    dot(m.top, 'Top', '#222');
    if (rect) {
      const el = { ...m.el, tall: m.el.tall > 0 ? m.el.tall : stairSpan(m.el).climb };
      const worst = window.Stairs.under(el, m.plan, window.Stairs.floorShape(rect));
      if (worst) dot(worst.at, `Least headroom ${lengthText(stairSpan(m.el).climb - stairSpan(m.el).slab - worst.high)}`, '#d9a520');
    }
    ctx.restore();
  }

  function floorOver(stair, rect, elements, layer, spec) {
    const item = L.ITEMS.find((it) => it.style === 'floorfill');
    return window.StairPlan.floorOver(stair, rect, elements, (r) => ({ ...L.make(item, r.c), id: M.uid(), layer }), spec);
  }
  /* The floor that would be built over `stair` for what was asked. */
  const floorRect = (stair, spec) => window.FloorShape.extend(stair, stairSpan(stair), spec || { mode: 'auto' }).rect;

  /* ---------- looking closer at stairs ---------- */

  for (const button of document.querySelectorAll('dialog [data-shut]')) button.addEventListener('click', () => button.closest('dialog').close());
  const node = (tag, text, props = {}) => control(tag, { ...props, ...(text === undefined ? {} : { textContent: text }) });
  const sheet = (rows, head) => {
    const out = node('table');
    for (const [i, cells] of [...(head ? [head] : []), ...rows].entries()) {
      const tr = node('tr');
      for (const c of cells) tr.append(node(head && !i ? 'th' : 'td', c));
      out.append(tr);
    }
    return out;
  };

  /* The stair chosen, with what surrounds it: heights, the floor shapes over it and the beams. */
  function stairScene() {
    const el = only();
    if (!el || !window.Stairs.is(el)) return null;
    const floors = floorsNow(), i = Math.max(0, floors.findIndex((f) => f.id === (state.floor || Fl.GROUND)));
    const ctx = window.StairPlan.span(floors, i, el);
    const fills = floors[i + 1] ? floors[i + 1].elements.filter((e) => e.style === 'floorfill' && e.c) : [];
    return { el, floors, i, ctx, fills, beams: window.StairOpt.overhead(state.elements) };
  }

  function drawSection(cut) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const top = cut.height + Math.max(1.2, cut.ceilings.length ? 0.6 : 1.2), pad = 0.45;
    svg.setAttribute('viewBox', `${-pad} ${-top - 0.1} ${cut.length + pad * 2} ${top + 0.45}`);
    svg.setAttribute('role', 'img');
    const put = (tag, props, text) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(props)) n.setAttribute(k, v);
      if (text) n.textContent = text;
      svg.append(n);
      return n;
    };
    const text = (x, y, words, anchor = 'middle') => put('text', { x, y: -y, 'font-size': Math.max(0.14, cut.length / 34), 'text-anchor': anchor }, words);
    const line = (pts, name) => put('polyline', { class: name, points: pts.map(([x, y]) => `${x},${-y}`).join(' ') });
    const profile = [[0, 0]];
    for (const s of cut.steps) profile.push([s.x0, s.z], [s.x1, s.z]);
    put('polygon', { class: 'stairs', points: [...profile, [cut.length, 0]].map(([x, y]) => `${x},${-y}`).join(' ') });
    for (const c of cut.ceilings) put('rect', { class: 'floor', x: c.x0, y: -(c.y + cut.slab), width: c.x1 - c.x0 + 0.002, height: cut.slab });
    const pitch = cut.steps.flatMap((s) => [[s.x0, s.z], [s.x1, s.top]]);
    line(pitch, 'pitch');
    line(pitch.map(([x, y]) => [x, y + 1.95]), 'need');
    line([[cut.length + 0.2, 0], [cut.length + 0.2, cut.height]], 'dim');
    text(cut.length + 0.2, cut.height + 0.12, lengthText(cut.height), 'end');
    if (cut.lowest) {
      line([[cut.lowest.x, cut.lowest.line], [cut.lowest.x, cut.lowest.line + cut.lowest.clear]], 'dim');
      text(cut.lowest.x + 0.08, cut.lowest.line + cut.lowest.clear / 2, lengthText(cut.lowest.clear), 'start');
    }
    // the floor level with the storey above: how far it reaches over the flight, and how thick it is
    const level = cut.ceilings.filter((c) => Math.abs(c.y + cut.slab - cut.height) < 0.02);
    if (level.length) {
      const from = Math.min(...level.map((c) => c.x0)), to = Math.max(...level.map((c) => c.x1)), y = cut.height + 0.14;
      line([[from, y], [to, y]], 'dim');
      text((from + to) / 2, y + 0.08, `${lengthText(to - from)} of floor, ${lengthText(cut.slab)} thick`);
    }
    text(0, -0.25, 'Foot', 'start');
    text(cut.length, -0.25, 'Top', 'end');
    svg.setAttribute('aria-label', cut.lowest ? `Lowest headroom ${lengthText(cut.lowest.clear)}` : 'No floor over these stairs');
    return svg;
  }

  $('stair-section-open').addEventListener('click', () => {
    const s = stairScene();
    if (!s) return;
    const cut = window.StairPlan.section(s.el, s.ctx, s.fills, s.beams);
    const facts = [
      ['Floor to floor', lengthText(cut.height)], ['Steps', `${cut.steps.length}, ${lengthText(cut.rise)} high`],
      ['Floor structure', lengthText(cut.slab)],
      ['Lowest headroom under a floor or beam', cut.lowest ? lengthText(cut.lowest.clear) : 'Nothing over the stairs'],
      ['Code asks for', lengthText(1.95)],
      ['A level floor can reach', `${lengthText(cut.reach)} along the stairs from the foot`],
    ];
    if (cut.lowest && cut.lowest.clear < 1.945) facts.push(['To fix', `Raise the headroom ${lengthText(1.95 - cut.lowest.clear)}: stop the floor sooner, or lower the beam.`]);
    $('stair-section-body').replaceChildren(drawSection(cut), node('p', 'Dashed: the line over the step edges. Dotted red: 1.95 m above it. Grey: floor or beam overhead. Turning stairs are unrolled.', { className: 'note' }), sheet(facts));
    $('stair-section').showModal();
  });

  function showStorage() {
    const s = stairScene();
    if (!s) return;
    const held = window.StairPlan.storage(s.el, s.ctx, s.ctx.upper);
    const sq = (m2) => U.formatArea(m2, state.units);
    const cube = (m3) => (state.units === 'ft' ? `${Math.round(m3 * 35.315)} cu ft` : `${m3.toFixed(1)} m³`);
    const names = { full: 'Full height, 1.5 m or more', partial: 'Part height, 0.9 to 1.5 m', low: 'Low, under the slope', none: 'Too low to use' };
    const out = [node('h3', 'Under the stairs'), sheet(Object.entries(names).map(([k, n]) => [n, sq(held.classes[k].area), cube(held.classes[k].volume)]), ['Space', 'Floor', 'Volume'])];
    const ideas = node('ul');
    for (const i of held.ideas) ideas.append(node('li', `${i.name}: up to ${lengthText(i.long)} along the stairs by ${lengthText(i.deep)} deep, at least ${lengthText(i.tall)} high. ${i.note}`));
    out.push(held.ideas.length ? ideas : node('p', 'No part under these stairs is big enough for a cupboard.'));
    out.push(node('h3', 'Over the stairs, upstairs'));
    out.push(node('p', `Level floor can cover ${sq(held.flatArea)}. A shelf, linen cupboard or wardrobe can stand on it where it is 24" deep or more.`));
    if (!held.decks.length) out.push(node('p', 'No raised storage deck fits beyond the level floor.'));
    const list = node('ul');
    for (const d of held.decks) {
      const li = node('li', `Raised deck ${lengthText(d.lift)} up: adds ${sq(d.area)} with ${lengthText(d.tall)} to the ceiling (${cube(d.volume)}), and keeps ${lengthText(d.headroom)} over the stairs. Storage only, not somewhere to walk.`);
      const add = node('button', 'Add this storage deck', { type: 'button' });
      add.disabled = !s.floors[s.i + 1];
      add.addEventListener('click', () => addDeck(d));
      li.append(add);
      list.append(li);
    }
    out.push(list);
    if (held.decks.length && !s.floors[s.i + 1]) out.push(node('p', 'Add a floor above first.'));
    $('stair-storage-body').replaceChildren(...out);
    if (!$('stair-storage').open) $('stair-storage').showModal();
  }
  $('stair-storage-open').addEventListener('click', showStorage);

  function addDeck(d) {
    const s = stairScene();
    if (!s) return;
    const above = s.floors[s.i + 1], item = L.ITEMS.find((it) => it.style === 'floorfill');
    const deck = { ...L.make(item, d.rect.c), ...d.rect, id: M.uid(), layer: above.active, over: s.el.id, storage: true, lift: d.lift, label: 'Storage' };
    const elements = [...above.elements.filter((e) => !(e.over === s.el.id && e.storage)), deck];
    commit(state.elements, state.layers, Fl.set(state, above.id, { elements }, wallHeight()));
    $('stair-storage').close();
    say(`Storage deck added on ${above.name}. Press Undo to take it back.`);
  }

  $('stair-stack-open').addEventListener('click', () => {
    const floors = floorsNow();
    const out = window.StairPlan.stack(floors, {
      usual: state.wallThickness, mode: $('stair-mode').value, keep: kept(),
      blocks: (e) => window.Checks.stands(e, itemName(e), (L.match(e) || {}).group || ''),
    });
    const body = [];
    if (out.now) body.push(node('p', `Now: openings of ${floorArea(out.now.opening)} upstairs, and ${floorArea(out.now.ground)} of ground taken by the stack.`));
    if (out.why) body.push(node('p', out.why));
    const list = node('ol');
    for (const c of out.options) {
      const li = node('li', `${floorArea(Math.abs(c.gain))} ${c.gain >= 0 ? 'more' : 'less'} floor, ${floorArea(c.ground)} of ground. ${c.parts.map((p) => `${floors[p.floor].name}: ${layoutName(p)}`).join('; ')}.`);
      const use = node('button', 'Use this arrangement', { type: 'button' });
      use.addEventListener('click', () => useStack(c));
      li.append(use);
      list.append(li);
    }
    body.push(list, node('p', 'Each top step stays where it is. A rough check from the drawing: joists, beams and ducts are not included.', { className: 'note' }));
    $('stair-stack-body').replaceChildren(...body);
    $('stair-stack').showModal();
  });

  function useStack(choice) {
    const floors = floorsNow().map((f) => ({ ...f }));
    for (const part of choice.parts) {
      const floor = floors[part.floor];
      floor.elements = floor.elements.map((e) => (e.id === part.id ? { ...part.el, id: e.id, layer: e.layer, original: e.original || { style: e.style, w: e.w, h: e.h, c: e.c, angle: e.angle, flip: e.flip, type: e.type, stair: e.stair } } : e));
    }
    for (const part of choice.parts) {
      const above = floors[part.floor + 1];
      if (!above) continue;
      const stair = floors[part.floor].elements.find((e) => e.id === part.id);
      above.elements = floorOver(stair, part.cover, above.elements, above.active).elements;
    }
    const here = state.floor || Fl.GROUND;
    const patch = { floors: state.floors.map((f) => (f.id === here ? f : { ...f, elements: floors.find((g) => g.id === f.id).elements })) };
    commit(floors.find((f) => f.id === here).elements, state.layers, patch);
    $('stair-stack').close();
    clearLayouts();
    refreshInspector();
    draw();
    say('Stacked stairs changed, with the floors over them. Press Undo to go back.');
  }

  /* Colour laid over the plan to show headroom, floor, storage or walking space. */
  const OVERLAYS = [['', 'None'], ['headroom', 'Headroom'], ['floor', 'Floor'], ['storage', 'Storage'], ['walk', 'Walkway']];
  const LEGENDS = {
    '': [], headroom: [['good', 'clear'], ['close', 'only just'], ['bad', 'too low']], floor: [['floored', 'can be floor'], ['open', 'must stay open']],
    storage: [['full', 'full height'], ['partial', 'part'], ['low', 'low'], ['none', 'unusable']], walk: [['stair', 'stairs'], ['clear', 'keep clear']],
  };
  let overlay = '';
  function refreshOverlayPicks() {
    picks('stair-overlay', OVERLAYS, overlay, (value) => { overlay = value; refreshOverlayPicks(); draw(); });
    $('stair-legend').replaceChildren(...LEGENDS[overlay].flatMap(([band, words]) => {
      const dot = node('i');
      dot.style.background = window.StairPlan.BANDS[overlay][band];
      return [dot, document.createTextNode(words)];
    }));
  }
  /* The stairs on the floor being drawn, and those coming up from the floor below. Drawn in plan coordinates. */
  function paintOverlay() {
    if (!overlay) return;
    const P = window.StairPlan, floors = floorsNow();
    const here = Math.max(0, floors.findIndex((f) => f.id === (state.floor || Fl.GROUND)));
    ctx.save();
    for (const i of [here - 1, here]) {
      if (i < 0) continue;
      const fills = floors[i + 1] ? floors[i + 1].elements.filter((e) => e.style === 'floorfill' && e.c) : [];
      for (const el of floors[i].elements.filter((e) => e.c && window.Stairs.is(e) && !(e.stair && e.stair.down))) {
        for (const z of P.zones(el, P.span(floors, i, el), overlay, fills, window.StairOpt.overhead(floors[i].elements))) {
          ctx.beginPath();
          z.poly.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.closePath();
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = P.BANDS[overlay][z.band];
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /* ---------- the floor plan check ---------- */

  const PREF_KEY = 'floorplan.prefs.v1';
  const prefs = () => ({ use: 'starter', custom: null, ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') });
  const savePrefs = (next) => localStorage.setItem(PREF_KEY, JSON.stringify({ ...prefs(), ...next }));
  function showPlanCheck() {
    closePopups();
    $('menu').open = false;
    const E2 = window.Efficiency, saved = prefs();
    const all = { ...E2.PRESETS, ...(saved.custom ? { custom: { ...saved.custom, name: 'My own' } } : {}) };
    const use = all[saved.use] ? saved.use : 'starter', preset = all[use];
    $('plan-preset').replaceChildren(...Object.entries(all).map(([id, p]) => new Option(p.name, id, false, id === use)));
    const out = E2.analyze(floorsNow(), { preset, usual: state.wallThickness, describe: (e) => itemName(e), len: lengthText });
    const sq = (m2) => U.formatArea(m2, state.units);
    const rows = [['Gross, with walls', 'gross'], ['Inside the walls', 'net'], ['Stairs', 'stair'], ['Open over stairs', 'open'], ['Floor built over stairs', 'recovered'], ['Inner walls', 'partition'], ['Halls and entry', 'hall'],
      ['Usable rooms', 'usable'], ['Storage rooms', 'storage'], ['Cupboards and closets', 'built'], ['Could be storage under stairs', 'under']]
      .map(([name, key]) => [name, ...out.floors.map((f) => sq(f[key])), ...(out.floors.length > 1 ? [sq(out.totals[key])] : [])]);
    const head = ['Area', ...out.floors.map((f) => f.name), ...(out.floors.length > 1 ? ['All'] : [])];
    const marks = { met: 'Met', missed: 'Missed', unknown: 'Can’t tell' };
    const wishes = sheet(out.wishes.map((w) => [w.label, marks[w.state], w.detail]), ['Preference', '', '']);
    for (const td of wishes.querySelectorAll('td')) if (td.textContent === 'Missed') td.className = 'missed';
    const share = out.totals.net ? Math.round((out.totals.hall / out.totals.net) * 100) : 0;
    $('plancheck-body').replaceChildren(sheet(rows, head), node('p', `Halls and entry take ${share}% of the space inside the walls.`), wishes,
      node('p', 'These are design preferences, not building code. Rooms are recognised by their names.', { className: 'note' }));
    $('plan-fields').replaceChildren(...Object.entries(E2.LABELS).map(([key, label]) => {
      const row = node('label', label), check = typeof preset[key] === 'boolean';
      const input = node('input', undefined, check ? { type: 'checkbox', checked: preset[key] } : { type: 'text', value: preset[key] ? lengthText(preset[key]) : '' });
      input.addEventListener('change', () => {
        const value = check ? input.checked : input.value.trim() ? U.parseLength(input.value, state.units) : 0;
        if (value === null || Number.isNaN(value)) return;
        savePrefs({ use: 'custom', custom: { ...preset, [key]: value } });
        showPlanCheck();
      });
      row.append(input);
      return row;
    }));
    if (!$('plancheck').open) $('plancheck').showModal();
  }
  $('plan-preset').addEventListener('change', () => { savePrefs({ use: $('plan-preset').value }); showPlanCheck(); });
  $('opt-plancheck').addEventListener('click', showPlanCheck);

  /* The stair takes the chosen layout, and the floor over it, if there is a floor above, is rebuilt to suit.
     Both are one step to undo. */
  function useLayout(m, build = false, spec = undefined) {
    const el = only();
    if (!el) return;
    // asked to build the floor, and there is no floor above yet: add one, and stay on this floor
    let base = state;
    if (build && !stairSpan(el).above) {
      const here = state.floor || Fl.GROUND;
      base = { ...state, ...Fl.add(state, { copy: true, usual: wallHeight(), uid: M.uid, newLayer: M.newLayer }) };
      base = { ...base, ...Fl.switchTo(base, here, wallHeight()) };
    }
    const original = el.original || { style: el.style, w: el.w, h: el.h, c: el.c, angle: el.angle, flip: el.flip, type: el.type, stair: el.stair };
    const next = { ...m.el, id: el.id, layer: el.layer, original };
    const elements = base.elements.map((e) => (e.id === el.id ? next : e));
    const all = Fl.all(base, wallHeight()), above = all[all.findIndex((f) => f.id === (base.floor || Fl.GROUND)) + 1];
    let floors = base === state ? null : { floors: base.floors, floor: base.floor }, note = 'Add a floor above to build the floor over it.';
    if (above) {
      const rect = window.FloorShape.extend(next, { climb: window.StairPlan.span(all, all.indexOf(above) - 1, next).climb, slab: Fl.slabOf(above) }, spec || { mode: 'auto' }).rect;
      const over = floorOver(next, rect, above.elements, above.active, spec || { mode: 'auto' });
      floors = Fl.set(base, above.id, { elements: over.elements }, wallHeight());
      note = over.kept ? 'The floor over it was reshaped by hand, so it was left as it is.' : `The floor over it on ${above.name} was rebuilt.`;
    }
    commit(elements, base.layers, floors);
    renderFloors();
    clearLayouts();
    refreshInspector();
    draw();
    say(`Stairs changed. ${note} Press Undo to go back.`);
  }

  /* A staircase with its width and tread depth kept: after it is made, stretched or changed. */
  function keepStair(el, was) {
    const St = window.Stairs;
    if (!St.is(el)) return el;
    St.setCeiling(climb(), drop());
    return { ...el, ...St.hold(el, was) };
  }

  /* When a straight or L-shaped stair is bigger than its room, offer a shape that fits with the same comfortable steps. */
  let stairFix = null;
  function suggestStairs(el) {
    const St = window.Stairs, box = $('stair-suggest');
    stairFix = null;
    box.hidden = true;
    const kind = St.kindOf(el);
    if (!['straight', 'landing', 'l'].includes(kind)) return;
    const rooms = visible().filter((e) => e.type === 'room' && G.pointInPolygon(el.c, M.ring(e)));
    const room = rooms.find((e) => !e.zone) || rooms[0];
    if (!room) return;
    const inner = room.zone ? [M.ring(room)] : W.faces(M.ring(room), state.wallThickness).inner;
    const turned = G.bbox(inner.flat().map((p) => G.rotate(p, -el.angle)));
    const across = turned.maxX - turned.minX + 0.02, deep = turned.maxY - turned.minY + 0.02;
    if ((el.w <= across && el.h <= deep) || (el.h <= across && el.w <= deep)) return;
    const shape = (name) => L.restyle(el, L.ITEMS.find((i) => i.name === name));
    const options = [
      ['L-shaped stairs', 'Reshape the L to fit', 'An L with these treads fits if the legs are shared out differently.'],
      ['Winder stairs', 'Use winder stairs', 'There is not room for this stair at a comfortable tread depth. Winder stairs turn the corner on three wedge steps and keep the same treads.'],
      ['U-shaped winder stairs', 'Use U-shaped winder stairs', 'There is not room for an L at a comfortable tread depth. Winder stairs that double back fit, with the same treads.'],
    ];
    for (const [name, label, why] of options) {
      const next = shape(name), fit = St.fitting(next, across, deep);
      if (!fit) continue;
      const angle = el.angle + (fit.turned ? Math.PI / 2 : 0);
      // slid back inside the room
      const half = (fit.turned ? { x: fit.h, y: fit.w } : { x: fit.w, y: fit.h });
      const at = G.rotate(el.c, -el.angle);
      const slide = (v, lo, hi, size) => Math.max(lo + size / 2, Math.min(hi - size / 2, v));
      const c = G.rotate({ x: slide(at.x, turned.minX, turned.maxX, half.x), y: slide(at.y, turned.minY, turned.maxY, half.y) }, el.angle);
      stairFix = { ...next, w: fit.w, h: fit.h, stair: fit.stair, angle, c };
      $('stair-suggest-why').textContent = why;
      $('stair-suggest-use').textContent = label;
      $('stair-suggest-use').hidden = false;
      box.hidden = false;
      return;
    }
    const need = St.hold(shape('U-shaped winder stairs'));
    $('stair-suggest-why').textContent = `No comfortable stair of this height fits this room. The smallest turning stair needs about ${lengthText(need.w)} by ${lengthText(need.h)}.`;
    $('stair-suggest-use').hidden = true;
    box.hidden = false;
  }
  /* One tap: floor on the level above, over as much of these stairs as Alberta's headroom allows. */
  function floorOverStairs(spec = { mode: 'auto' }) {
    const stair = only(), St = window.Stairs;
    if (!stair || !St.is(stair)) return;
    const down = !!(stair.stair && stair.stair.down);
    let floors = floorsNow(), i = floors.findIndex((f) => f.id === (state.floor || Fl.GROUND)), next = null;
    if (!down) {
      if (i + 1 >= floors.length) next = Fl.add(state, { copy: true, usual: wallHeight(), uid: M.uid, newLayer: M.newLayer });
      else next = Fl.switchTo(state, floors[i + 1].id, wallHeight());
      floors = Fl.all({ ...state, ...next }, wallHeight());
      i++;
    }
    if (i < 1) { say('There is no floor under these stairs yet. Add a basement under Floors first.'); return; }
    const climbing = Fl.climbIn(floors, floors[i - 1].id), slab = Fl.slabOf(floors[i]);
    const got = window.FloorShape.extend(stair, { climb: stair.tall > 0 ? stair.tall : climbing, slab }, spec);
    if (!got.rect) { say('No step of these stairs has 1.95 m of headroom under a floor here.'); return; }
    const above = { ...state, ...next };
    const { elements, made, kept } = floorOver(stair, got.rect, above.elements, above.active, spec);
    if (kept) { say('The floor over these stairs was reshaped by hand. Delete it first to have it rebuilt.'); return; }
    if (spec.purpose) made.label = spec.purpose;
    if (next) goFloor({ ...next, elements }, true);
    else commit(elements);
    selected.clear();
    selected.add(made.id);
    renderFloors();
    refreshInspector();
    draw();
    say(`${sq(got.area)} of floor built over the stairs on ${floorsNow().find((f) => f.id === state.floor).name}. Press Undo to take it back.`);
  }

  /* What each use needs, at least, in inches: [width, depth]. */
  const PURPOSES = { '': null, Bedroom: null, Hallway: [36, 36], Wardrobe: [36, 24], 'Linen closet': [24, 16], Laundry: [36, 36] };
  let target = null; // { stairId, points } drawn on the floor above, kept from the stair's middle in its own directions
  const lengthOf = (id) => U.parseLength($(id).value, state.units) || 0;
  function asked() {
    const el = only() || byId(askingFor);
    const mode = $('stair-build-mode').value, purpose = $('stair-build-purpose').value;
    const spec = { mode: ['storage', 'opening'].includes(mode) ? 'polygon' : mode };
    if (mode === 'size') Object.assign(spec, { w: lengthOf('stair-build-w'), d: lengthOf('stair-build-d'), turned: $('stair-build-turned').checked });
    if (mode === 'area') spec.area = (parseFloat($('stair-build-size').value.replace(',', '.')) || 0) * (state.units === 'ft' ? 0.09290304 : 1);
    if (mode === 'drawn') spec.target = target && el && target.stairId === el.id ? target.points : null;
    if (purpose) spec.purpose = purpose;
    return spec;
  }
  /* Why the shape a floor would take will not do for what it is wanted for, or ''. */
  function tooSmall(rect, purpose) {
    const need = PURPOSES[purpose];
    if (!need || !rect) return '';
    const [w, d] = [rect.w, rect.h].sort((a, b) => b - a);
    return w >= need[0] * 0.0254 - 0.01 && d >= need[1] * 0.0254 - 0.01 ? '' : `A ${purpose.toLowerCase()} wants at least ${need[0]}" by ${need[1]}" clear; this is ${lengthText(w)} by ${lengthText(d)}.`;
  }

  let askingFor = null;
  function askFloor() {
    const stair = only();
    if (!stair || !window.Stairs.is(stair)) return;
    if (stair.stair && stair.stair.down) { floorOverStairs(); return; }
    window.Stairs.setCeiling(climb(), drop());
    askingFor = stair.id;
    $('stair-build').showModal();
    sizeFloor();
  }
  function sizeFloor() {
    const el = only() || byId(askingFor);
    if (!el) return;
    const mode = $('stair-build-mode').value, spec = asked();
    for (const row of $('stair-build').querySelectorAll('[data-for]')) row.hidden = row.dataset.for !== mode;
    $('stair-build-label').textContent = `Floor wanted (${state.units === 'ft' ? 'sq ft' : 'm²'})`;
    $('stair-build-options').replaceChildren();
    $('stair-build-found').textContent = '';
    const ctx = stairSpan(el), got = window.FloorShape.extend(el, ctx, spec);
    const best = window.FloorShape.extend(el, ctx, { mode: 'polygon' });
    const unset = (mode === 'size' && !(spec.w && spec.d)) || (mode === 'area' && !spec.area) || (mode === 'drawn' && !spec.target);
    const note = tooSmall(got.rect, spec.purpose);
    const words = [`As the stairs are now, at most ${sq(best.most)} fits over them with 1.95 m of headroom${best.rect ? ` (${lengthText(best.rect.w)} by ${lengthText(best.rect.h)} across)` : ''}.`];
    if (!unset && got.rect && got.fits) words.push(`This choice gives ${sq(got.area)}, ${lengthText(got.rect.w)} by ${lengthText(got.rect.h)}${got.rect.shape ? ' across, with square steps or angles' : ', a plain rectangle'}.`);
    if (!unset && !got.fits) words.push(`What you asked for does not fit: ${sq(got.short)} of it would be too low over the stairs.`);
    if (note) words.push(note);
    $('stair-build-fits').textContent = words.join(' ');
    $('stair-build-now').disabled = unset || !got.rect || !got.fits;
    $('stair-build-partly').hidden = unset || got.fits || !got.rect;
    $('stair-build-partly').textContent = got.rect ? `Build only what fits, ${sq(got.area)}` : '';
    const bigger = (mode === 'auto' || mode === 'rect') && !note;
    $('stair-build-find').hidden = unset || bigger || (mode === 'polygon' || mode === 'ortho') && !note;
    $('stair-build-deck').hidden = mode !== 'storage';
    if (bigger) findBigger(el);
  }
  /* Stairs that would leave a bigger plain rectangle of floor, listed without being asked for. */
  let searching = 0;
  function findBigger(el) {
    const mine = ++searching;
    $('stair-build-found').textContent = 'Looking for stairs that give a bigger rectangle…';
    setTimeout(() => {
      if (mine !== searching || !$('stair-build').open) return;
      const ground = searchGround(el), spec = { mode: 'rect', purpose: asked().purpose };
      const of = (e) => window.FloorShape.extend(e, ground, spec);
      const now = of(el), had = now.rect ? now.area : 0;
      const out = window.StairOpt.optimize(el, {
        ...ground, mode: 'upper', count: 40, maxMove: buildMove(), prefs: stairWants(),
        keep: { ...kept(), steps: !$('stair-build-steps').checked }, width: $('stair-build-narrow').checked ? 34 * 0.0254 : 0,
        accepts: (m) => { const got = of(m.el); return !!got.rect && got.area > had + 0.2; },
      });
      const best = out.options.map((m) => ({ m, got: of(m.el) })).sort((a, b) => b.got.area - a.got.area).slice(0, 4);
      // with none that fit, the ones something stands in the way of, so it can be seen and moved
      const barred = best.length ? [] : (out.barred || []).map((m) => ({ m, got: of(m.el) })).sort((a, b) => b.got.area - a.got.area)
        .filter((c, i, list) => list.findIndex((d) => Math.abs(d.got.area - c.got.area) < 0.05 && d.m.plan.kind === c.m.plan.kind) === i).slice(0, 4);
      $('stair-build-found').textContent = best.length ? 'These stairs give a bigger rectangle. Preview one, then Apply.'
        : barred.length ? 'Bigger rectangles are possible, but something is in the way of each. Preview one to see it in red.'
          : 'No stairs of this kind, with what you have locked, give a bigger rectangle.';
      $('stair-build-options').replaceChildren(...[...best, ...barred].map(({ m, got }) => layoutCard(m, out.now, () => startPreview(m, out.now, true, spec),
        `${sq(got.area)} rectangle, ${lengthText(got.rect.w)} by ${lengthText(got.rect.h)}: ${layoutName(m)}`)));
    }, 30);
  }
  const buildMove = () => ($('stair-build-move').value === 'any' ? Infinity : +$('stair-build-move').value * 0.0254);
  for (const id of ['stair-build-mode', 'stair-build-purpose', 'stair-build-turned', 'stair-build-move', 'stair-build-steps', 'stair-build-narrow']) $(id).addEventListener('change', sizeFloor);
  for (const id of ['stair-build-size', 'stair-build-w', 'stair-build-d']) $(id).addEventListener('input', sizeFloor);
  $('stair-build-now').addEventListener('click', () => { const spec = asked(); $('stair-build').close(); floorOverStairs(spec); });
  $('stair-build-partly').addEventListener('click', () => { const spec = asked(); $('stair-build').close(); floorOverStairs(spec); });
  $('stair-build-deck').addEventListener('click', () => { $('stair-build').close(); showStorage(); });
  $('stair-build-find').addEventListener('click', () => {
    const el = only() || byId(askingFor);
    if (!el) return;
    const spec = asked(), mode = $('stair-build-mode').value, ground = searchGround(el);
    // the stair has to give the floor asked for, big enough for its use
    const accepts = (m) => {
      if (mode === 'opening' || mode === 'storage') return true;
      // an outline is kept from the present stair's middle, so it is carried to where this layout stands
      const moved = spec.target ? { ...spec, target: retarget(spec.target, el, m.el) } : spec;
      const got = window.FloorShape.extend(m.el, ground, moved);
      return !!got.rect && got.fits && !tooSmall(got.rect, spec.purpose);
    };
    const out = window.StairOpt.optimize(el, {
      ...ground, mode: mode === 'opening' ? 'upper' : $('stair-mode').value, maxMove: buildMove(), prefs: stairWants(),
      keep: { ...kept(), steps: !$('stair-build-steps').checked }, width: $('stair-build-narrow').checked ? 34 * 0.0254 : 0,
      ...(mode === 'opening' || mode === 'storage' ? {} : { accepts }),
    });
    $('stair-build-found').textContent = out.options.length ? 'These manage it. Preview one before anything changes.'
      : out.now ? `${mode === 'opening' || mode === 'storage' ? out.why : `No stairs that fit this room, with what you have locked, can take it. The most floor any of them gives is ${sq(out.most)}. More needs a further-moving bottom step, a taller main floor, a thinner floor structure, or a raised storage deck.`}` : out.why;
    $('stair-build-options').replaceChildren(...out.options.map((m) => layoutCard(m, out.now,
      () => startPreview(m, out.now, true, spec.target ? { ...spec, target: retarget(spec.target, el, m.el) } : spec))));
  });
  /* A drawn outline, kept from one stair's middle in its directions, seen from another's. */
  function retarget(points, from, to) {
    return points.map((p) => G.rotate(G.sub(G.add(from.c, G.rotate(p, from.angle || 0)), to.c), -(to.angle || 0)));
  }

  /* Drawing the floor wanted, corner by corner, on the floor above. */
  let drawing2 = null; // { stairId, back, points }
  $('stair-build-draw').addEventListener('click', () => {
    const el = only() || byId(askingFor);
    if (!el) return;
    const floors = floorsNow(), here = state.floor || Fl.GROUND, above = floors[floors.findIndex((f) => f.id === here) + 1];
    if (!above) { say('Add a floor above first, then draw on it.'); return; }
    $('stair-build').close();
    drawing2 = { stair: el, back: here, points: [] };
    goFloor(Fl.switchTo(state, above.id, wallHeight()));
    renderFloors();
    $('draw-bar').hidden = false;
    say('Tap each corner of the floor you want over the stairs, then Done.');
  });
  function finishDrawing(keep) {
    const d = drawing2;
    if (!d) return;
    drawing2 = null;
    $('draw-bar').hidden = true;
    goFloor(Fl.switchTo(state, d.back, wallHeight()));
    renderFloors();
    const el = byId(d.stair.id);
    if (!el) return;
    select([el]);
    refreshInspector();
    if (keep && d.points.length > 2) target = { stairId: el.id, points: d.points.map((p) => G.rotate(G.sub(p, el.c), -(el.angle || 0))) };
    askingFor = el.id;
    $('stair-build').showModal();
    sizeFloor();
  }
  $('draw-done').addEventListener('click', () => {
    if (drawing2 && drawing2.points.length < 3) { say('Tap at least three corners.'); return; }
    finishDrawing(true);
  });
  $('draw-back').addEventListener('click', () => { if (drawing2) { drawing2.points.pop(); draw(); } });
  $('draw-cancel').addEventListener('click', () => finishDrawing(false));
  // taken before the drawing tools see them
  stage.addEventListener('pointerdown', (e) => {
    if (!drawing2 || e.target !== canvas) return;
    e.stopPropagation();
    e.preventDefault();
    drawing2.points.push(G.snapPoint(toWorld(local(e)), 0.0254));
    draw();
  }, true);
  function paintDrawing() {
    if (!drawing2 || !drawing2.points.length) return;
    const px = 1 / view.scale, pts = drawing2.points;
    ctx.save();
    ctx.beginPath();
    pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(79,138,91,0.3)'; ctx.strokeStyle = '#2f5d3a'; ctx.lineWidth = 2 * px;
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2f5d3a';
    for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, 5 * px, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  $('stair-floor').addEventListener('click', askFloor);

  /* One tap: the same flight on the level below or above, in the same spot. */
  function stackStairs(where) {
    const el = only();
    if (!el || !window.Stairs.is(el)) return;
    const got = Fl.stack(state, el.id, where, { usual: wallHeight(), uid: M.uid, newLayer: M.newLayer });
    if (!got) return;
    if (got.already) { say('There are already stairs in that spot.'); return; }
    commit(got.patch.elements, got.patch.layers, got.patch);
    renderFloors();
    refreshInspector();
    draw();
    const floors = got.added.length ? ` ${got.added.join(' and ')} added.` : '';
    const under = got.opened ? ' The top flight is now open underneath, so it does not block the one below.' : '';
    say(`Stairs added on ${got.name}.${floors}${under} Press Undo to take it back.`);
  }
  $('stair-stack-under').addEventListener('click', () => stackStairs('under'));
  $('stair-stack-over').addEventListener('click', () => stackStairs('over'));

  $('stair-suggest-use').addEventListener('click', () => { const next = stairFix; if (next) updateSelected(() => next); });

  const changeStair = (change) => { updateSelected(change); refreshInspector(); };
  const setStair = (key, value) => changeStair((el) => {
    const stair = { ...el.stair };
    if (value === undefined) delete stair[key]; else stair[key] = value;
    const next = { ...el, stair };
    if (!Object.keys(stair).length) delete next.stair;
    return key === 'steps' ? keepStair(next, el) : next;
  });

  $('stair-climb').addEventListener('change', (e) => {
    const typed = e.target.value.trim(), value = typed ? U.parseLength(typed, state.units) : 0;
    if (typed && !(value >= 0.3 && value <= 10)) { say('Type how high the stairs climb, such as 2.7 m or 9\'.'); refreshInspector(); return; }
    updateSelected((el) => { const { tall, ...rest } = el; return keepStair(value ? { ...rest, tall: value } : rest, el); });
  });
  // a riser height is met with a whole number of steps, so it lands as close as the climb allows; it is kept if the climb changes
  $('stair-rise').addEventListener('change', (e) => {
    const value = U.parseLength(e.target.value.trim(), state.units);
    if (!(value >= 0.1 && value <= 0.3)) { say('Type a riser height such as 7" or 18 cm.'); refreshInspector(); return; }
    updateSelected((el) => { const { steps, ...stair } = el.stair || {}; return keepStair({ ...el, stair: { ...stair, riser: value } }, el); });
  });
  $('stair-depth').addEventListener('change', (e) => {
    const value = U.parseLength(e.target.value.trim(), state.units);
    if (!(value >= 0.15 && value <= 0.6)) { say('Type a tread depth such as 10" or 25 cm.'); refreshInspector(); return; }
    updateSelected((el) => { const { free, ...stair } = el.stair || {}; return keepStair({ ...el, stair: { ...stair, tread: value } }, el); });
  });
  $('stair-split').addEventListener('change', (e) => {
    const value = Number(e.target.value.trim()), turn = only() && window.Stairs.turning(only());
    if (!turn || !(value >= 0 && value <= turn.most)) { say(`Type a number of steps from 0 to ${turn ? turn.most : 12}.`); refreshInspector(); return; }
    changeStair((el) => window.Stairs.turnAfter(el, value));
  });
  $('stair-nosing').addEventListener('change', (e) => setStair('nosing', e.target.checked ? undefined : false));
  $('stair-goes-up').addEventListener('click', () => setStair('down', undefined));
  $('stair-goes-down').addEventListener('click', () => setStair('down', true));
  $('stair-swap').addEventListener('click', () => {
    const el = only();
    if (!el) return;
    setStair('reverse', (el.stair && el.stair.reverse) ? undefined : true);
  });
  $('stair-risers').addEventListener('change', (e) => updateSelected((el) => P.patch(el, 'risers', { off: !e.target.checked })));
  $('stair-steps').addEventListener('change', (e) => {
    const typed = e.target.value.trim(), value = Math.round(Number(typed));
    if (typed && !(value >= 3 && value <= 40)) { say('Type a number of steps from 3 to 40.'); refreshInspector(); return; }
    setStair('steps', typed ? value : undefined);
  });
  // the run's width and each leg's length are set on their own; the footprint follows from them
  const resizeStair = (change) => updateSelected((el) => keepStair({ ...el, ...window.Stairs.resize(el, change) }, el));
  $('stair-width').addEventListener('change', (e) => {
    const value = U.parseLength(e.target.value.trim(), state.units);
    if (!(value >= 0.4 && value <= 4)) { say('Type a stair width such as 99 cm or 39".'); refreshInspector(); return; }
    resizeStair({ width: value });
  });
  for (const i of [0, 1]) {
    $(`stair-run${i}`).addEventListener('change', (e) => {
      const value = U.parseLength(e.target.value.trim(), state.units);
      const turn = only() && window.Stairs.turning(only());
      if (!(value >= 0.2 && value <= 20) && !(turn && value >= 0 && value <= 20)) { say('Type the length of that run, such as 1.2 m or 4\'.'); refreshInspector(); return; }
      // on a turning stair a longer run means more steps in it, not deeper ones
      if (turn) {
        const treads = Math.round(value / turn.going);
        changeStair((el) => window.Stairs.turnAfter(el, i ? turn.all - treads : treads));
        return;
      }
      const runs = [];
      runs[i] = value;
      resizeStair({ runs });
    });
  }

  /* A floor built over stairs says what it gives and lets its shape be changed, from the floor it is on. */
  function fillStair(fill) {
    const floors = floorsNow(), i = floors.findIndex((f) => f.id === (state.floor || Fl.GROUND));
    const stair = i > 0 && fill.over ? floors[i - 1].elements.find((e) => e.id === fill.over) : null;
    return stair ? { stair, ctx: window.StairPlan.span(floors, i - 1, stair) } : null;
  }
  function refreshFloorOver(el) {
    const on = !!el && el.style === 'floorfill';
    $('sel-over-row').hidden = !on;
    if (!on) return;
    for (const id of ['sel-type-row', 'sel-style-row', 'sel-parts-row', 'sel-tall-row', 'sel-lift-row', 'sel-rest-row', 'sel-left', 'sel-right', 'sel-rotate', 'sel-mirror-x', 'sel-mirror-y']) $(id).hidden = true;
    const found = fillStair(el);
    $('sel-over-shape').parentElement.hidden = !found || el.lift > 0;
    if (!found) { $('sel-over-facts').textContent = 'Not linked to stairs on the floor below, so it does not follow any.'; return; }
    const f = window.StairPlan.figures(el, found.stair, found.ctx);
    const words = [`Gives ${sq(f.area)}, ${sq(f.covered)} of it over the stairs.`, `Stair opening left: ${sq(f.open)}.`];
    if (f.headroom !== null) words.push(`Least headroom under it: ${lengthText(f.headroom)}, ${f.headroom >= 1.95 - 0.005 ? `${lengthText(Math.max(0, f.headroom - 1.95))} to spare over 1.95 m` : 'below the 1.95 m the code asks: shrink it or change the stairs'}.`);
    if (el.made && el.made !== window.StairPlan.shaped(el)) words.push('Reshaped by hand, so it no longer follows the stairs.');
    $('sel-over-facts').textContent = `${words.join(' ')} Structure has not been checked.`;
    $('sel-over-shape').value = (el.spec && el.spec.mode) || 'polygon';
  }
  $('sel-over-shape').addEventListener('change', () => {
    const el = only(), found = el && fillStair(el);
    if (!found) return;
    const value = $('sel-over-shape').value;
    if (!['auto', 'polygon', 'rect', 'ortho'].includes(value)) return; // a chosen size or outline is made in the stairs' own dialog
    const spec = { mode: value };
    const rect = window.FloorShape.extend(found.stair, found.ctx, spec).rect;
    if (!rect) return;
    const { elements, made, kept } = floorOver(found.stair, rect, state.elements.map((e) => (e.id === el.id ? { ...e, made: window.StairPlan.shaped(e) } : e)), el.layer, spec);
    if (kept) return;
    commit(elements);
    selected.clear();
    selected.add(made.id);
    refreshInspector();
    draw();
  });

  function refreshInspector() {
    const single = only();
    // the panel asks the 3D shapes about the piece; it opens as soon as they are here
    inspector.hidden = !selected.size || !loaded.engine;
    if (!selected.size || !loaded.engine) return;
    const many = !single, same = many ? alike() : null, el = single || (same && same[0]);
    const items = state.elements.filter((e) => selected.has(e.id));
    const oneNote = items.length > 0 && items[0].note && items.every((e) => e.note === items[0].note);
    $('sel-many').hidden = !many || oneNote || !!same;
    const nRooms = items.filter((e) => e.type === 'room').length, nWalls = items.filter((e) => e.type === 'wall').length;
    $('sel-merge').hidden = !(many && (nRooms > 1 || nWalls > 1));
    $('sel-merge').textContent = nRooms > 1 ? 'Merge into one room' : 'Join into one wall';
    $('sel-title').textContent = oneNote ? 'Handwritten label' : same ? `${selected.size} × ${nameOf(el)}` : many ? `${selected.size} items selected` : nameOf(el);

    const type = el ? el.type : '';
    const linear = M.LINEAR.includes(type), boxed = M.BOXED.includes(type);
    const show = (id, on) => { $(id).hidden = !on; };
    show('sel-label-row', !many && !['ink', 'image', 'measure'].includes(type));
    show('sel-type-row', !many && !['text', 'ink', 'image', 'measure'].includes(type) && !isFitting(el));
    // their finishes start folded away; other pieces open as the person left the section
    $('sec-style').open = !isFitting(el) && sections['sec-style'] !== false;
    // a piece of furniture is rarely renamed, so its size comes first; a room's name is what it is picked for
    $('sec-name').open = sections['sec-name'] ?? !boxed;
    show('sel-style-row', !!el && L.variants(el).length > 1);
    show('sel-parts-row', !!el && P.has(el));
    refreshColourAreas(el);
    const wall = pickedWall();
    const shapes = wall ? null : shapeSelected();
    show('sel-w-row', (linear && type !== 'wall') || boxed || !!shapes);
    show('sel-h-row', boxed || !!shapes);
    show('sel-size-as-row', !!shapes);
    show('sel-sizes', !!shapes);
    const free = freeWall();
    show('sel-wall-row', (!!wall && !wall.el.pts.some((q) => Number.isFinite(q.arc) && Math.abs(q.arc) >= 1)) || !!free);
    if (free) for (const side of ['inside', 'outside', 'centre']) $(`sel-wall-${side}`).value = lengthText(free.now[side]);
    refreshInside(items);
    refreshStairs(el);
    show('sel-drag-row', tool === 'select' && (type === 'room' || type === 'wall'));
    for (const mode of ['move', 'pull', 'bend']) $(`drag-${mode}`).setAttribute('aria-pressed', String(dragMode === mode));
    refreshThickness();
    refreshExtras(el, items);
    refreshOpening(items);
    refreshElevation(wall ? [] : items);
    refreshRoomName(wall ? [] : items);
    show('sel-angle-row', !many && (linear || boxed || type === 'image'));
    const bending = type === 'wall' || type === 'curve' || !!pickedWall();
    show('sel-sweep-row', bending);
    if (bending) $('sel-sweep').value = extentShown();
    show('sel-radius-row', type === 'curve');
    show('sel-flip', type === 'door' || type === 'window');
    show('sel-hinge', type === 'door');
    show('sel-opening', type === 'door' || type === 'window' || type === 'sliding');
    show('sel-bend', type === 'wall');
    show('sel-split', type === 'room' && !el.zone);
    refreshArea(type === 'room' ? el : null);
    show('sel-lines', boxed && !many);
    const atCorner = type === 'room' && !many && corner && corner.id === el.id && corner.index < el.pts.length ? corner.index : null;
    show('sel-point', atCorner !== null && el.pts.length > 3);
    show('sel-corner-row', atCorner !== null);
    show('sel-corner-90', atCorner !== null);
    if (atCorner !== null) $('sel-corner').value = Math.round(E.cornerAngle(el, atCorner) * 10) / 10;
    show('sel-square', type === 'room' && !many);
    if (shapes) {
      const sizes = sizesOf(shapes), size = sizes[state.sizeAs];
      const name = { inside: 'Inside', outside: 'Outside', centre: 'Centre' }[state.sizeAs];
      $('sel-w-name').textContent = `${name} width (${state.units})`;
      $('sel-h-name').textContent = `${name} depth (${state.units})`;
      $('sel-size-as').value = state.sizeAs;
      $('sel-w').value = lengthText(size.w);
      $('sel-h').value = lengthText(size.h);
      const pair = (s) => `${U.formatLength(s.w, state.units, state.precision)} × ${U.formatLength(s.h, state.units, state.precision)}`;
      $('sel-sizes').replaceChildren(`Inside ${pair(sizes.inside)}`, document.createElement('br'), `Outside ${pair(sizes.outside)}`);
    }
    // one wall of a room has its own panel: only what belongs to that wall
    for (const id of ['sel-copy', 'sel-duplicate', 'sel-left', 'sel-right', 'sel-rotate', 'sel-mirror-x', 'sel-mirror-y']) show(id, !wall);
    show('sel-whole', !!wall);
    $('sel-delete-name').textContent = wall ? 'Delete this wall' : 'Delete';
    if (wall) {
      for (const id of ['sel-label-row', 'sel-type-row', 'sel-style-row', 'sel-zone-row', 'sel-inside-row', 'sel-fill-row', 'sel-split']) show(id, false);
      $('sel-title').textContent = 'Wall';
      const long = wall.line.slice(1).reduce((sum, p, i) => sum + G.dist(wall.line[i], p), 0);
      const straight = !wall.el.pts.some((q) => Number.isFinite(q.arc) && Math.abs(q.arc) >= 1);
      show('sel-sizes', !straight);
      $('sel-sizes').replaceChildren(`Length ${U.formatLength(long, state.units, state.precision)}`);
      if (straight) {
        for (const side of ['inside', 'outside', 'centre']) $(`sel-wall-${side}`).value = lengthText(W.wallLength(wall.el, wall.index, side, state.wallThickness));
      }
    }
    if (many) $('sel-over-row').hidden = true;
    if (many && !same) return;

    $('sel-label').value = type === 'text' ? el.text : el.label || '';
    $('sel-type').value = type in M.TYPE_NAMES ? type : '';
    const styles = L.variants(el);
    const current = L.match(el);
    $('sel-parts-reset').onclick = () => updateSelected((e) => P.reset(e));
    $('sel-style').replaceChildren(...styles.map((entry) => {
      const pick = control('button', { type: 'button', 'aria-pressed': String(entry === current) });
      pick.append(control('span', { textContent: said(entry.title || entry.name) }), thumbnailCopy(entry));
      pick.addEventListener('click', () => updateSelected((el) => { const next = L.restyle(el, entry); if (next.stair) delete next.stair.free; return keepStair(next); }));
      return pick;
    }));

    if (P.has(el)) {
      $('sel-parts').replaceChildren(...P.list(el).map((piece) => {
        const now = P.get(el, piece.id), gone = !!now.off;
        const row = control('div', { className: 'piece' });
        const name = control('span', { textContent: piece.name });
        const toggle = control('button', { type: 'button', textContent: gone ? 'Put back' : 'Remove', 'aria-pressed': String(gone) });
        toggle.setAttribute('aria-label', `${gone ? 'Put back' : 'Remove'} ${piece.name}`);
        toggle.addEventListener('click', () => updateSelected((e) => P.patch(e, piece.id, { off: !gone })));
        const colour = control('input', { type: 'color', value: P.colour(el, piece.id) || piece.rgb || '#b08a62', disabled: gone });
        colour.setAttribute('aria-label', `Colour of ${piece.name}`);
        colour.addEventListener('change', () => updateSelected((e) => P.patch(e, piece.id, { fill: colour.value })));
        const finish = control('select', { disabled: gone });
        finish.setAttribute('aria-label', `Material of ${piece.name}`);
        for (const [value, label] of P.MATERIALS) finish.append(control('option', { value, textContent: label, selected: value === (now.mat || '') }));
        finish.addEventListener('change', () => updateSelected((e) => P.patch(e, piece.id, { mat: finish.value, lib: '' })));
        const plain = control('button', { type: 'button', textContent: 'Colour as drawn', hidden: !(now.fill || now.lib) || gone });
        plain.addEventListener('click', () => updateSelected((e) => P.patch(e, piece.id, { fill: '', lib: '', ...(now.lib ? { mat: '' } : {}) })));
        const from = libraryButton(piece.id, piece.name, now);
        from.disabled = gone;
        row.append(name, toggle, colour, finish, from, plain);
        return row;
      }));
      $('sel-parts-reset').hidden = !P.changed(el);
    }

    if (!shapes) $('sel-w-name').textContent = `${linear ? 'Length' : 'Width'} (${state.units})`;
    if (!shapes) $('sel-h-name').textContent = `Depth (${state.units})`;
    if (el && window.Stairs.is(el)) {
      $('sel-w-name').textContent = `Overall width (${state.units})`;
      $('sel-h-name').textContent = `Overall depth (${state.units})`;
    }
    $('sel-radius-name').textContent = `Radius (${state.units})`;
    if (linear) $('sel-w').value = lengthText(G.dist(el.a, el.b));
    if (linear && M.sizedDoor(el)) {
      $('sel-w-name').textContent = `Door width, in a ${lengthText(G.dist(el.a, el.b))} frame opening`;
      $('sel-w').value = lengthText(M.doorSize(el));
    }
    if (boxed) { // several alike show a size only when they all share it
      const shared = (key) => (!same || same.every((e) => Math.abs(e[key] - el[key]) < 0.001) ? lengthText(el[key]) : '');
      $('sel-w').value = shared('w');
      $('sel-h').value = shared('h');
    }
    if (!many && (linear || boxed || type === 'image')) $('sel-angle').value = degrees(angleOfElement(el));
    if (type === 'curve') $('sel-radius').value = lengthText(el.r);
    if (!many) refreshFloorOver(el);
  }

  const said = (name) => (state.units === 'ft' ? String(name).replace(/(\d+(?:\.\d+)?) cm\b/g, (_, cm) => `${[9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 48, 54, 60, 66, 72, 96].reduce((a, b) => (Math.abs(b - cm / 2.54) < Math.abs(a - cm / 2.54) ? b : a))}"`)
    .replace(/(\d+(?:\.\d+)?) m\b/g, (_, m) => `${Math.round(m / 0.3048)}'`) : name);
  const nameOf = (el) => said(el.type === 'furniture' || (M.BOXED.includes(el.type) && el.item)
    ? L.titled((typeof el.item === 'string' && el.item) || (L.match(el) || {}).name || M.TYPE_NAMES[el.type]) : M.TYPE_NAMES[el.type]);

  /* ---------- arc extent ---------- */

  /* Which way is out of a room: 1 or -1, so that "positive bows outward" holds. */
  const turnsOf = (room) => (room.pts.reduce((sum, p, i) => sum + G.cross(p, room.pts[(i + 1) % room.pts.length]), 0) < 0 ? -1 : 1);

  function extentShown() {
    const picked = pickedWall();
    if (picked) return Math.round((picked.el.pts[picked.index].arc || 0) * turnsOf(picked.el));
    const el = only();
    return el.type === 'curve' ? Math.round((el.sweep * 180) / Math.PI) : 0;
  }

  function setExtent(value) {
    const picked = pickedWall();
    const el = picked ? picked.el : only();
    if (!el) return;
    replaceElement(el.id, picked ? E.setExtent(el, value * turnsOf(el), picked.index) : E.setExtent(el, value));
    refreshInspector();
  }

  /* ---------- colour, height, groups and lining up ---------- */

  /* One paint chart for everything that can be coloured, with the device's own picker for any other colour. */
  const PALETTE = [['White', '#fbfaf7'], ['Ivory', '#f4efe6'], ['Cream', '#efe4cc'], ['Linen', '#e8dfce'], ['Greige', '#d8cebd'], ['Sand', '#cdb99a'], ['Mushroom', '#b3a597'], ['Taupe', '#a8998a'],
    ['Light grey', '#d4d5d3'], ['Stone grey', '#b9b7b0'], ['Grey', '#8e908f'], ['Charcoal', '#4a4540'], ['Black', '#2b2a29'], ['Light oak', '#d9bd93'], ['Oak', '#c6a57c'], ['Honey', '#b8894f'],
    ['Walnut', '#98775a'], ['Rich walnut', '#75533a'], ['Dark walnut', '#5e4431'], ['Cherry', '#8a4a35'], ['Mint', '#bcd6c4'], ['Sage', '#c9cdb8'], ['Moss', '#9aa58c'], ['Olive', '#8a8a5c'], ['Deep green', '#56634f'],
    ['Forest', '#3f5a43'], ['Emerald', '#2f6b55'], ['Powder blue', '#c5d8e4'], ['Sky blue', '#9cbdd4'], ['Dusty blue', '#7f98ac'], ['Teal', '#3e7377'], ['Navy', '#3d4a5e'], ['Ink blue', '#253049'],
    ['Blush', '#e7c6bb'], ['Dusty rose', '#c79289'], ['Terracotta', '#b8694a'], ['Rust', '#9c4b30'], ['Red', '#a02c28'], ['Burgundy', '#6e2b36'], ['Plum', '#6b4a63'], ['Lilac', '#c3b4cf'],
    ['Butter', '#f1dc9c'], ['Apricot', '#e3a878'], ['Ochre', '#b57f35'], ['Mustard', '#c99a2e']];
  const FILLS = [['None', ''], ...PALETTE];
  const HEX = /^#[0-9a-f]{6}$/i;
  const NONE = 'linear-gradient(135deg, #fff 44%, #b3261e 46%, #b3261e 54%, #fff 56%)';
  /* A row of paint chips ending in "any colour". `pick(value)` is called with a chip's colour. */
  function chips(box, list, pick) {
    box.classList.add('palette');
    box.replaceChildren(...list.map(([name, value]) => {
      const b = control('button', { type: 'button', className: 'swatch', title: name, 'aria-label': name, 'aria-pressed': 'false' });
      b.dataset.fill = value;
      b.style.background = value || NONE;
      b.addEventListener('click', () => pick(value));
      return b;
    }));
    const any = control('input', { type: 'color', className: 'any', title: 'Any colour', 'aria-label': 'Any colour', value: '#8899aa' });
    any.addEventListener('change', () => pick(any.value.toLowerCase()));
    // the eyedropper: a colour taken from anything that can be seen
    const drop = control('button', { type: 'button', className: 'dropper', title: 'Pick a colour from the screen', 'aria-label': 'Pick a colour from the screen' });
    drop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5l4 4M13 7l4 4-8.5 8.5-4.5 1 1-4.5zM15 5l1.6-1.6a2.1 2.1 0 013 0l1 1a2.1 2.1 0 010 3L19 9"/></svg>';
    drop.addEventListener('click', () => {
      if (window.EyeDropper) { // Chrome and Edge: anywhere on the screen, other windows included
        new window.EyeDropper().open().then((r) => pick(r.sRGBHex.toLowerCase())).catch(() => {});
        return;
      }
      // Safari keeps its eyedropper inside its own colour sheet
      say('Tap the eyedropper at the top of the colour sheet, then tap the colour you want.');
      any.click();
    });
    box.append(any, drop);
  }
  const press = (box, value) => {
    for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(value !== null && b.dataset.fill === value));
    const any = box.querySelector('.any'), own = HEX.test(value || '') && ![...box.querySelectorAll('button')].some((b) => b.dataset.fill === value);
    if (HEX.test(value || '')) any.value = value;
    any.classList.toggle('chosen', own);
  };
  /* A colour menu gets the chips under it, and accepts any colour they or the picker give. */
  function paintChart(select) {
    const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    const box = document.createElement('div');
    const known = (value) => [...select.options].some((o) => o.value === value);
    const allow = (value) => { if (HEX.test(value) && !known(value)) select.append(new Option((PALETTE.find(([, v]) => v === value) || ['Your colour'])[0], value)); };
    Object.defineProperty(select, 'value', {
      get: () => native.get.call(select),
      set: (value) => { allow(value); native.set.call(select, value); press(box, value); },
    });
    chips(box, PALETTE, (value) => { select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); });
    select.addEventListener('change', () => press(box, select.value));
    (select.closest('label') || select).after(box);
  }

  function fillSelected(value) {
    commit(state.elements.map((e) => {
      if (!selected.has(e.id) || !(M.BOXED.includes(e.type) || e.type === 'room')) return e;
      const { fill, ...rest } = e;
      return value ? { ...rest, fill: value } : rest;
    }));
  }

  const optionalLength = (m) => (m > 0 ? lengthText(m) : '');

  /* Height and height off the floor are read off the piece as drawn: from its lowest point to its highest. */
  const standing = (el) => (window.Mesh3D && M.BOXED.includes(el.type) && !window.Stairs.is(el) && !M.isGround(el) ? window.Mesh3D.offFloor(el, wallHeight()) : null);
  const flush = (m) => (Math.abs(m) < 0.004 ? 0 : m);
  /* The piece with its lowest point `want` off the floor. */
  function raised(el, want) {
    let lift = want > 0 ? want : 0.001; // 0 means "wherever it is usually hung", so aim from just above it
    for (let i = 0; i < 4; i++) {
      const at = standing({ ...el, lift });
      if (!at || Math.abs(want - at.low) < 0.002) break;
      lift = Math.max(0.001, lift + want - at.low);
    }
    const next = { ...el, lift: Math.round(lift * 1000) / 1000 };
    if (next.lift <= 0.002) delete next.lift;
    return next;
  }
  /* The piece `want` tall from bottom to top, standing where it did; null when it only comes in one height. */
  function stretched(el, want) {
    const was = standing(el);
    if (!was) return { ...el, tall: want, sized: true };
    let next = { ...el, tall: want, sized: true };
    for (let i = 0; i < 4; i++) {
      const at = standing(next);
      if (Math.abs(want - (at.high - at.low)) < 0.003) break;
      next = { ...next, tall: Math.max(0.02, next.tall + want - (at.high - at.low)) };
    }
    const at = standing(next);
    if (Math.abs(want - (at.high - at.low)) > 0.02) return null;
    return Math.abs(at.low - was.low) > 0.004 ? raised(next, Math.max(0, was.low)) : next;
  }

  function refreshExtras(el, items) {
    const one = el;
    el = el || (alike() || [])[0];
    const boxed = !!el && M.BOXED.includes(el.type);
    const colourable = items.filter((e) => M.BOXED.includes(e.type) || e.type === 'room');
    $('sel-fill-row').hidden = !colourable.length || colourable.every(isFitting);
    const redrawable = items.filter(hasNewLook);
    $('sel-look-row').hidden = !redrawable.length;
    if (redrawable.length) $('sel-look').value = redrawable.every((e) => !window.Redrawn.own(e)) ? '1' : '';
    // glass is offered for whatever has some: the piece is built once, and asked
    const panes = items.filter(hasGlass);
    $('sel-glass-row').hidden = !panes.length;
    $('sel-glass-mix').hidden = !panes.length;
    if (panes.length) showGlass(panes[0].glass || '');
    const shared = new Set(colourable.map((e) => e.fill || ''));
    press($('sel-fills'), shared.size === 1 ? [...shared][0] : null);
    $('sel-tall-row').hidden = !boxed;
    showSizes(only());
    $('sel-lift-row').hidden = !boxed;
    $('sel-rest-row').hidden = !boxed || !one || M.isGround(el);
    $('sel-fit-row').hidden = !boxed || window.Stairs.is(el);
    if (boxed) {
      $('sel-to-ceiling').hidden = M.isGround(el) || !!el.hung;
      $('sel-to-ceiling').setAttribute('aria-pressed', String(!!el.reach));
      $('sel-cab-top').hidden = !stacks(el);
      $('sel-cab-top').setAttribute('aria-pressed', String(el.cab === 'stacked'));
    }
    refreshInside3(items.length === 1 ? items[0] : null);
    if (boxed && !M.isGround(el)) {
      $('sel-on-floor').setAttribute('aria-pressed', String(!(el.lift > 0)));
      $('sel-on-top').setAttribute('aria-pressed', String(!!el.sits));
      $('sel-on-ceiling').setAttribute('aria-pressed', String(!!el.hung));
    }
    $('sel-name-row').hidden = !boxed;
    if (boxed) {
      const at = standing(el);
      $('sel-tall').value = optionalLength(at ? at.high - Math.max(0, at.low) : el.tall);
      $('sel-lift').value = optionalLength(at ? flush(at.low) : el.lift);
      $('sel-show-name').checked = !!el.showName;
    }
    const groups = new Set(items.map((e) => e.group || ''));
    const bundles = new Set(items.map((e) => e.group || e.note || e.id)).size;
    $('sel-group').hidden = items.length < 2 || (groups.size === 1 && !groups.has(''));
    $('sel-ungroup').hidden = !items.some((e) => e.group);
    $('sel-align-row').hidden = bundles < 2;
    for (const b of $('sel-align-row').querySelectorAll('[data-align="across"], [data-align="down"]')) b.disabled = bundles < 3;
  }

  /* Riders of the given items settle again onto their new tops. */
  function reseat(ids) {
    const riders = state.elements.filter((e) => e.sits && ids.has(e.sits));
    if (!riders.length) return;
    const byIdNow = new Map(state.elements.map((e) => [e.id, e]));
    const moved = new Map(riders.map((r) => {
      const support = byIdNow.get(r.sits);
      const t = topOf(support, [r.c, ...G.rectCorners(r.c, r.w * 0.4, r.h * 0.4, r.angle || 0)]);
      return [r.id, t > 0.05 ? { ...r, lift: Math.round(t * 1000) / 1000 } : r];
    }));
    state.elements = state.elements.map((e) => moved.get(e.id) || e);
    changed();
  }

  const setOnSelected = (key, value) => updateSelected((el) => {
    const next = { ...el };
    if (value) next[key] = value;
    else delete next[key];
    return next;
  });

  for (const [id, key] of [['sel-tall', 'tall'], ['sel-lift', 'lift']]) {
    $(id).addEventListener('change', (e) => {
      const typed = e.target.value.trim();
      const value = typed ? U.parseLength(typed, state.units) : 0;
      if (typed && !(value >= 0 && value <= 30)) {
        say(state.units === 'ft' ? 'Type a height such as 3\' or 34".' : 'Type a height such as 0.9 or 90 cm.');
        refreshInspector();
        return;
      }
      let fixed = false; // a piece that comes in one height only
      updateSelected((el) => {
        if (!typed) { const next = { ...el }; delete next[key]; if (key === 'tall') delete next.sized; return next; }
        if (!standing(el)) { const next = { ...el, [key]: value }; if (!value) delete next[key]; if (key === 'tall') next.sized = value > 0; return next; }
        if (key === 'lift') return raised(el, value);
        const next = value > 0 && stretched(el, value);
        fixed = fixed || !next;
        return next || el;
      });
      if (fixed) say('This piece comes in one height.');
      // a height typed by hand is no longer "up to the ceiling"; a new height off the floor keeps reaching it
      updateSelected((el) => {
        if (!el.reach) return el;
        if (key === 'lift') return reaching(el);
        const { reach, ...rest } = el;
        return rest;
      });
      if (key === 'lift') state.elements = state.elements.map((el) => { // a height typed by hand stays put
        if (!selected.has(el.id)) return el;
        const { sits, hung, liftSet, ...rest } = el;
        return rest.lift > 0 ? { ...rest, liftSet: true } : rest;
      });
      reseat(selected);
    });
  }
  /* ---------- size to the room ---------- */
  const reaching = (el) => ({ ...el, reach: true, tall: Math.max(0.05, +(wallHeight() - (el.lift > 0 ? el.lift : 0)).toFixed(3)) });
  // cupboards that can take a second cupboard on top
  const stacks = (el) => {
    const unit = el.unit || {};
    if (el.style === 'kunit') return unit.kind === 'wall' || unit.kind === 'tall';
    if (el.style === 'kcorner') return !!unit.wall; // an upper corner; a corner under the counter has nothing to go on
    if (el.style === 'kfridge') return unit.type !== 'mini' && unit.type !== 'drawers';
    if (el.style === 'fridgesurround') return true;
    if (window.Mudroom.TOPS[el.style]) return true;
    return ['wallcab', 'glasscab', 'kpantry', 'pantry', 'ktower', 'walloven', 'larder4', 'openlarder', 'larderwall', 'pantrywall', 'ovenwall', 'bookshelf', 'builtinshelves'].includes(el.style);
  };
  const RODS = ['mudwall', 'mudwardrobe', 'mudbench', 'wardrobe', 'mirrorrobe', 'closetlit', 'opencloset', 'kidwardrobe'];
  const THINGS = ['mudwall', 'mudshelf', 'mudwardrobe', 'mudbench', 'mudlockers', 'closedlockers', 'shoewall', 'shoecupboard', 'broomcab', 'wardrobe', 'mirrorrobe', 'closetlit', 'opencloset', 'kidwardrobe', 'archbuiltin', 'flutedshelves', 'benchfire', 'archshelves'];
  const DRESSED = ['archbuiltin', 'flutedshelves', 'benchfire', 'archshelves']; // their things are ornaments, not clothes
  function refreshInside3(el) {
    const style = el && (el.type === 'wardrobe' ? 'wardrobe' : el.style);
    // a closet unit of shelves or drawers has no rod to move
    const rods = RODS.includes(style) && !(style === 'closetlit' && !['hang', 'double'].includes((el.unit || {}).kind));
    $('sel-closet-row').hidden = !rods;
    $('sel-closet-out-row').hidden = !(rods && style !== 'mudbench');
    $('sel-things-row').hidden = !THINGS.includes(style);
    $('sel-things-name').textContent = DRESSED.includes(style) ? 'Vases, books, lights and pictures' : 'Clothes, shoes and baskets inside';
    $('sel-split-run').hidden = style !== 'mudwall';
    if (rods) {
      $('sel-closet-name').textContent = style === 'mudbench' ? 'Hook height' : style === 'mudwall' ? 'Rod and hook height' : 'Closet rod height';
      $('sel-closet').value = el.rod > 0 ? lengthText(el.rod) : '';
      $('sel-closet-out').value = String(el.rodOut || 0);
    }
    $('sel-things').checked = !!el && el.bare !== true;
  }
  $('sel-closet').addEventListener('change', (e) => {
    const value = e.target.value.trim() ? U.parseLength(e.target.value.trim(), state.units) : 0;
    if (e.target.value.trim() && !(value > 0.4 && value < 3)) { say('Type a height off the floor, such as 5\' 6" or 66".'); refreshInspector(); return; }
    setOnSelected('rod', value);
  });
  $('sel-closet-out').addEventListener('change', (e) => setOnSelected('rodOut', +e.target.value));
  $('sel-things').addEventListener('change', (e) => setOnSelected('bare', !e.target.checked));
  $('sel-split-run').addEventListener('click', () => {
    const el = only();
    if (!el || el.style !== 'mudwall') return;
    const group = M.uid(), a = el.angle || 0;
    let x = -el.w / 2;
    const parts = window.Mudroom.split(el).map(([style, w]) => {
      const entry = L.ITEMS.find((i) => i.style === style), at = x + w / 2;
      x += w;
      const { id, c, w: was, item, ...rest } = el;
      return { ...rest, ...L.make(entry, { x: el.c.x + Math.cos(a) * at, y: el.c.y + Math.sin(a) * at }), id: M.uid(), w, h: el.h, angle: a, group, part: true,
        ...(el.tall > 0 ? { tall: el.tall } : {}), ...(el.unit ? { unit: el.unit } : {}) };
    });
    commit(state.elements.flatMap((e) => (e.id === el.id ? parts : [e])));
    select(parts);
    refreshInspector();
    say('Now in pieces. Tap one again to change it, swap it or delete it.');
  });

  $('sel-cab-top').addEventListener('click', () => {
    const el = lead();
    if (!el) return;
    const on = el.cab !== 'stacked';
    updateSelected((e) => {
      const { cab, reach, tall, sized, ...rest } = e;
      // a stretched cabinet goes back to its own shape first, so the second one has somewhere to go
      // a fridge standing on its own is boxed in first, so the cupboard has panels to sit on
      return { ...rest, ...(e.reach ? {} : { tall, sized }), ...(on ? { cab: 'stacked' } : {}), ...(on && e.style === 'kfridge' ? { unit: { ...e.unit, surround: true } } : {}) };
    });
    if (on) say(`A second cabinet now runs from this one to the ceiling, ${lengthText(wallHeight())} up.`);
    reseat(selected);
    refreshInspector();
  });
  $('sel-to-ceiling').addEventListener('click', () => {
    const el = lead();
    if (!el) return;
    if (el.reach) updateSelected((e) => { const { reach, tall, sized, ...rest } = e; return rest; });
    else {
      updateSelected(reaching);
      say(`Now reaches the ceiling, ${lengthText(wallHeight())} up.`);
    }
    reseat(selected);
    refreshInspector();
  });

  /* The walls, room edges and pieces at the same height that could stop `el` from getting wider. */
  function inTheWay(el) {
    const span = (o) => { const low = o.lift > 0 ? o.lift : 0; return [low, low + Math.max(0.02, heightOf(o))]; };
    const [low, high] = span(el), usual = state.wallThickness || 0.1;
    const shapes = [];
    // a wall stops things at its face, so it counts with its full thickness
    const slab = (a, b, thick) => {
      const u = G.unit(G.sub(b, a)), n = { x: (-u.y * thick) / 2, y: (u.x * thick) / 2 };
      shapes.push([G.add(a, n), G.add(b, n), G.sub(b, n), G.sub(a, n)]);
    };
    // curtains and blinds hang in front of furniture: only walls and each other stop them, and they stop nothing else
    const hangs = (o) => !!window.Curtains.DRAW[o.style], soft = hangs(el);
    for (const o of visible()) {
      if (o.id === el.id || o.sits === el.id) continue;
      if (o.type === 'room') {
        if (o.zone) continue; // an open-plan area has no walls of its own
        const curved = o.pts.some((p) => Math.abs(p.arc) >= 1), pts = curved ? M.outline(o) : o.pts;
        pts.forEach((p, i) => slab(p, pts[(i + 1) % pts.length], p.t || usual));
      } else if (o.type === 'wall' || o.type === 'curve') {
        const line = M.outline(o);
        for (let i = 1; i < line.length; i++) slab(line[i - 1], line[i], o.thick || usual);
      } else if (M.BOXED.includes(o.type) && !M.isGround(o)) {
        if (soft !== hangs(o)) continue;
        if (Math.max(o.w, o.h) < 0.35) continue; // a tap, a socket or an ornament is no obstacle
        const [from, to] = span(o);
        if (to > low + 0.01 && from < high - 0.01) shapes.push(M.outline(o));
      }
    }
    return shapes;
  }
  $('sel-fill-width').addEventListener('click', () => {
    const el = only();
    if (!el) return;
    const angle = el.angle || 0, found = G.freeSpan(el.c, angle, el.h, inTheWay(el));
    if (found.left === null && found.right === null) { say('Nothing beside it to fill up to. Move it between two walls or pieces.'); return; }
    const left = found.left === null ? -el.w / 2 : found.left, right = found.right === null ? el.w / 2 : found.right;
    const width = right - left, shift = (left + right) / 2;
    if (!(width >= 0.05)) { say('There is no room to either side.'); return; }
    // a modelled piece would grow taller as it grows wider unless its height is held
    const held = el.model && !(el.tall > 0) ? { tall: +heightOf(el).toFixed(3) } : {};
    updateSelected((e) => ({ ...e, ...held, w: +width.toFixed(4), c: { x: e.c.x + Math.cos(angle) * shift, y: e.c.y + Math.sin(angle) * shift } }));
    reseat(selected);
    say(`Now ${lengthText(width)} wide.`);
    refreshInspector();
  });

  $('sel-show-name').addEventListener('change', (e) => setOnSelected('showName', e.target.checked));
  chips($('sel-fills'), FILLS, fillSelected);
  for (const id of ['sel-pulls', 'sel-cab-colour', 'sel-trim-colour', 'sel-ceiling-paint', 'sel-ceiling-trim', 'sel-wall-paint', 'sel-cloth', 'fridge-finish', 'dish-finish', 'sink-bowl']) paintChart($(id));

  /* ---------- a room, with or without what is in it ---------- */

  const roomIds = (items) => items.filter((e) => e.type === 'room').map((e) => e.id);
  /* Everything that goes with the selected rooms when their contents are wanted. */
  function insideSelected() {
    const rooms = roomIds(chosen());
    const inside = E.contentsOf(pickable(), rooms);
    const walls = [...rooms, ...inside.map((e) => e.id)];
    return { inside, openings: E.openingsOn(pickable(), walls) };
  }

  function refreshInside(items) {
    const rooms = roomIds(items);
    const { inside, openings } = rooms.length ? insideSelected() : { inside: [], openings: [] };
    $('sel-inside-row').hidden = !inside.length;
    if (!inside.length) return;
    $('sel-room-only').setAttribute('aria-pressed', String(!inside.some((e) => selected.has(e.id))));
    $('sel-room-all').setAttribute('aria-pressed', String([...inside, ...openings].every((e) => selected.has(e.id))));
  }

  function takeContents(on) {
    const { inside, openings } = insideSelected();
    for (const el of [...inside, ...openings]) if (on) selected.add(el.id); else selected.delete(el.id);
    grabbed = on; // with its contents, dragging a wall carries the lot; alone, it moves that wall
    corner = null;
    refreshInspector();
    draw();
  }
  $('sel-room-only').addEventListener('click', () => takeContents(false));
  $('sel-room-all').addEventListener('click', () => takeContents(true));

  /* The selection, plus the doors and windows in its walls, which travel with them.
     Copies take every one; moving or deleting leaves those a neighbour also uses. */
  function carried(shared = false) {
    const ids = withNotes(selected);
    const open = new Set(pickable().map((e) => e.id)); // never anything hidden or locked
    for (const el of E.openingsOn(state.elements, [...ids], shared)) if (open.has(el.id)) ids.add(el.id);
    // whatever stands on a carried item goes with it, and whatever stands on that
    for (let grew = true; grew;) {
      grew = false;
      for (const el of state.elements) if (el.sits && ids.has(el.sits) && !ids.has(el.id) && open.has(el.id)) { ids.add(el.id); grew = true; }
    }
    return ids;
  }

  function duplicateSelected() {
    if (!selected.size) return;
    const ids = [...carried(true)];
    let copies = E.duplicate(state.elements, ids, M.uid, Math.max(0.3, state.snap));
    // a copied room goes beside the first rather than on top of it
    const beside = copies.some((e) => e.type === 'room');
    if (beside) {
      const box = E.bounds(state.elements.filter((e) => ids.includes(e.id)));
      const offset = Math.max(0.3, state.snap);
      copies = copies.map((e) => M.translate(e, { x: box.w + 0.6 - offset, y: -offset }));
    }
    select(copies);
    commit(state.elements.concat(copies));
    refreshInspector();
    say(beside ? 'Copied to the right. Drag the copy where you want it.' : 'Copied. Drag the copy where you want it.');
  }

  /* ---------- copy and paste ---------- */

  /* What was copied is kept on this device, so it can go on another floor or another project. */
  const CLIPBOARD = 'floorplan.clipboard.v1';
  let clip = null;
  try {
    const kept = JSON.parse(localStorage.getItem(CLIPBOARD));
    const items = kept.items.filter(isElement);
    if (items.length) clip = { items, images: kept.images || {} };
  } catch { /* nothing copied yet */ }
  let pasting = false; // Paste was tapped: the next tap on the plan says where
  let pointedAt = null; // where the mouse or Pencil last was, for Ctrl+V

  function setPasting(on) {
    pasting = on && !!clip;
    $('paste').setAttribute('aria-pressed', String(pasting));
    $('paste').hidden = !clip;
  }

  function copySelected() {
    if (!selected.size) return;
    const ids = carried(true);
    const items = JSON.parse(JSON.stringify(state.elements.filter((e) => ids.has(e.id))));
    const images = {};
    for (const el of items) if (el.type === 'image' && state.images[el.src]) images[el.src] = state.images[el.src];
    clip = { items, images };
    try { localStorage.setItem(CLIPBOARD, JSON.stringify(clip)); } catch { /* too big to keep: it can still be pasted until the app closes */ }
    setPasting(false);
    say('Copied. Tap Paste, then tap where you want it.');
  }

  /* A copy of the clipboard, with its middle at `at`. */
  function pasteAt(at) {
    if (!clip) return;
    const open = (id) => state.layers.some((l) => l.id === id && l.visible && !l.locked);
    if (!open(state.active)) {
      say(`The layer "${activeLayer().name}" cannot be drawn on. Change it under Layers.`);
      return;
    }
    let copies = E.duplicate(clip.items, clip.items.map((e) => e.id), M.uid, 0);
    const box = E.bounds(copies);
    const step = state.snap > 0 ? state.snap : 0.001; // whole steps, so walls stay on the grid
    const by = { x: Math.round((at.x - box.cx) / step) * step, y: Math.round((at.y - box.cy) / step) * step };
    const ids = new Set(copies.map((e) => e.id));
    copies = copies.map((e) => {
      let next = M.translate(e, by);
      if (next.sits && !ids.has(next.sits)) { const { sits, lift, ...rest } = next; next = rest; } // what it stood on stayed behind
      return { ...next, layer: open(next.layer) ? next.layer : state.active };
    });
    // a door or window copied by itself goes into the nearest wall
    if (copies.length === 1 && !M.BOXED.includes(copies[0].type)) copies = [E.snapToWall(copies[0], visible(), 0.6)];
    for (const [key, src] of Object.entries(clip.images)) if (!state.images[key] && String(src).startsWith('data:image/')) state.images[key] = src;
    setTool('select');
    select(copies);
    standBy(at);
    commit(state.elements.concat(copies));
    if (restAll(ids)) { save(); draw(); }
    refreshInspector();
    say('Pasted. Drag it to move it.');
  }

  const middleOfView = () => toWorld({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 });
  $('sel-copy').addEventListener('click', copySelected);
  $('paste').addEventListener('click', () => {
    const on = !pasting;
    if (on) { setTool('select'); dismiss(); } // the whole plan is clear to tap
    setPasting(on);
    if (on) say('Tap where you want it.');
  });
  setPasting(false);

  $('sel-merge').addEventListener('click', () => {
    const ids = new Set(selected);
    const rooms = state.elements.filter((e) => ids.has(e.id) && e.type === 'room').length > 1;
    const result = rooms ? Mg.rooms(state.elements, ids, Math.max(0.35, state.wallThickness * 2)) : Mg.walls(state.elements, ids, Math.max(0.35, state.wallThickness * 2));
    if (result.error) { say(result.error); return; }
    commit(result.elements);
    select(result.id ? result.elements.filter((e) => e.id === result.id) : result.elements.filter((e) => ids.has(e.id)));
    refreshInspector();
    say(rooms ? `Merged into one room${result.removedOpenings ? `. ${result.removedOpenings} door or window in the shared wall was removed` : ''}.` : 'Walls joined.');
  });

  function groupSelected(on) {
    const group = on ? M.uid() : null;
    const ids = withNotes(selected);
    commit(state.elements.map((e) => {
      if (!ids.has(e.id)) return e;
      const { group: was, ...rest } = e;
      return group ? { ...rest, group } : rest;
    }));
    say(on ? 'Grouped. Tapping one now picks them all.' : 'Ungrouped.');
  }

  $('sel-duplicate').addEventListener('click', duplicateSelected);
  $('sel-group').addEventListener('click', () => groupSelected(true));
  $('sel-ungroup').addEventListener('click', () => groupSelected(false));
  for (const b of document.querySelectorAll('[data-align]')) {
    b.addEventListener('click', () => {
      commit(E.align(state.elements, [...withNotes(selected)], b.dataset.align));
      refreshInspector();
    });
  }

  /* The selection when it is one room, or several walls and nothing else. */
  function shapeSelected() {
    const items = state.elements.filter((e) => selected.has(e.id));
    const walls = items.length > 2 && items.every((e) => e.type === 'wall' || M.LINEAR.includes(e.type))
      && items.filter((e) => e.type === 'wall').length > 2;
    if (walls) return items.filter((e) => e.type === 'wall');
    return items.length === 1 && items[0].type === 'room' ? items : null;
  }

  /* Several of the very same piece picked together, such as a group of four stools: the panel treats them as one. */
  function alike() {
    if (selected.size < 2) return null;
    const items = state.elements.filter((e) => selected.has(e.id));
    const sort = (e) => `${e.type}|${e.style || ''}|${(typeof e.item === 'string' && e.item) || (L.match(e) || {}).name || ''}`;
    return items.length === selected.size && items.every((e) => M.BOXED.includes(e.type) && !window.Stairs.is(e) && sort(e) === sort(items[0])) ? items : null;
  }
  const lead = () => only() || (alike() || [])[0];

  function updateSelected(change) {
    const el = only();
    if (el) {
      const next = change(el);
      if (next) replaceElement(el.id, next);
    } else if (alike()) {
      commit(state.elements.map((e) => (selected.has(e.id) ? change(e) || e : e)));
      refreshInspector();
    }
  }

  /* Change every selected item together, about their shared middle. */
  function transformSelected(change) {
    if (!selected.size) return;
    const box = E.bounds(chosen());
    const pivot = { x: box.cx, y: box.cy };
    corner = null;
    const ids = carried();
    const shift = new Map(); // note id -> how far its middle travels
    for (const e of state.elements) {
      if (!ids.has(e.id) || !e.note || shift.has(e.note)) continue;
      const own = E.bounds(state.elements.filter((x) => x.note === e.note));
      const middle = { x: own.cx, y: own.cy };
      const moved = change({ type: 'text', p: middle }, pivot).p;
      shift.set(e.note, G.sub(moved, middle));
    }
    commit(state.elements.map((e) => {
      if (!ids.has(e.id)) return e;
      return e.note ? M.translate(e, shift.get(e.note)) : change(e, pivot);
    }));
  }
  const turnSelected = (deg) => transformSelected((e, pivot) => E.rotate(e, (deg * Math.PI) / 180, pivot));

  $('sel-label').addEventListener('change', (e) => {
    updateSelected((el) => {
      if (el.type === 'text' && !e.target.value.trim()) return null;
      const next = M.applyLabel(el, e.target.value);
      // a name just typed should be seen, even where names were hidden
      return next.type === 'room' && next.label && !M.nameShown(next, state.show) ? { ...next, nameShown: true } : next;
    });
    refreshInspector();
  });

  /* ---------- how far a door stands open ---------- */

  /* Every door on every floor, fully open (a quarter turn for hinged ones) or shut, as one undo step. */
  const setDoor = (open) => (el) => {
    const swing = M.OPENINGS.includes(el.type) && M.doorSwing(el);
    return swing ? { ...el, open: open ? (swing.unit === '%' ? 100 : Math.min(90, swing.max)) : 0 } : el;
  };
  const doorsEverywhere = () => floorsNow().flatMap((f) => f.elements).filter((el) => M.OPENINGS.includes(el.type) && M.doorSwing(el));
  function allDoors(open) {
    if (!doorsEverywhere().length) { say('There are no doors to open or close yet.'); return; }
    const set = setDoor(open);
    commit(state.elements.map(set), state.layers, { floors: state.floors.map((f) => (f.elements ? { ...f, elements: f.elements.map(set) } : f)) });
    refreshInspector();
    say(open ? 'All doors are open.' : 'All doors are closed.');
  }
  for (const [id, open] of [['opt-doors-open', true], ['opt-doors-close', false]]) $(id).addEventListener('click', () => { closePopups(); $('menu').open = false; allDoors(open); });
  const doorsLabel = () => {
    const doors = doorsEverywhere();
    $('three-doors').hidden = !doors.length;
    $('three-doors').textContent = doors.some((el) => M.doorOpen(el) > 0) ? 'Close all doors' : 'Open all doors';
  };
  $('three-doors').addEventListener('click', () => {
    allDoors($('three-doors').textContent === 'Open all doors');
    doorsLabel();
    put3d(true);
  });

  /* The selected doors that can be set together: all of one kind of measure. */
  function openingDoors() {
    const doors = chosen().filter((e) => M.doorSwing(e));
    return doors.filter((e) => M.doorSwing(e).unit === M.doorSwing(doors[0]).unit);
  }

  function openAs(value) {
    const ids = new Set(openingDoors().map((e) => e.id));
    return state.elements.map((e) => (ids.has(e.id) ? M.folded({ ...e, open: Math.min(M.doorSwing(e).max, Math.max(0, value)) }) : e));
  }

  /* Desks and tables that can be had with or without their chairs. */
  const chairable = () => (pickedWall() ? [] : chosen().filter((e) => M.seating(e) && M.chaired({ ...e, noChairs: false })));
  $('sel-chairs').addEventListener('change', (e) => {
    const ids = new Set(chairable().map((el) => el.id));
    commit(state.elements.map((el) => (ids.has(el.id) ? { ...el, noChairs: !e.target.checked } : el)));
    refreshInspector();
  });

  function refreshOpening(items) {
    const robes = chosen().length > 0 && chosen().every((el) => el.style === 'closetlit');
    const cornered = robes && chosen().some((el) => (el.unit || {}).kind === 'corner'); // the corner unit stays open, one size pair
    $('sel-robe-row').hidden = !robes || cornered;
    if (robes) $('robe-doors').value = (chosen()[0].unit || {}).doors || '';
    $('sel-robe-width-row').hidden = !robes || cornered;
    if (robes && !cornered) { // the usual widths of closet units, with this one's own where it is something else
      const now = Math.round((chosen()[0].w / U.INCH) * 10) / 10, sold = [12, 18, 24, 30, 36, 48];
      const named = (n) => (state.units === 'ft' ? `${n}\u2033` : `${+(n * U.INCH * 100).toFixed(1)} cm (${n}\u2033)`);
      $('robe-width').replaceChildren(...(sold.includes(now) ? sold : [...sold, now].sort((a, b) => a - b)).map((n) => new Option(named(n), n)));
      $('robe-width').value = String(now);
    }
    const tables = chairable();
    $('sel-chairs-row').hidden = !tables.length;
    $('sel-chairs').checked = tables.some((el) => !el.noChairs);
    const doors = pickedWall() ? [] : openingDoors();
    $('sel-open-row').hidden = !doors.length;
    if (!doors.length) return;
    const { unit } = M.doorSwing(doors[0]);
    const max = Math.max(...doors.map((e) => M.doorSwing(e).max));
    const values = new Set(doors.map((e) => M.doorOpen(e)));
    const value = M.doorOpen(doors[0]);
    $('sel-open').max = max;
    $('sel-open').value = value;
    $('sel-open-value').textContent = values.size > 1 ? 'Mixed' : `${value}${unit}`;
    const chairs = doors.every((e) => M.chaired(e));
    $('sel-open-name').textContent = chairs ? 'Chairs pulled out' : 'How far open';
    const steps = chairs ? [['Pushed in', 0], ['Half', 50], ['Pulled out', 100]] : unit === '%' ? [['Closed', 0], ['Half', 50], ['Open', 100]]
      : [0, 45, 90, 180].filter((v) => v <= max).map((v) => [v ? `${v}\u00b0` : 'Closed', v]);
    $('sel-open-choices').replaceChildren(...steps.map(([name, v]) => {
      const b = control('button', { type: 'button', textContent: name });
      b.setAttribute('aria-pressed', String(values.size === 1 && value === v));
      b.addEventListener('click', () => { commit(openAs(v)); refreshInspector(); });
      return b;
    }));
  }

  // the door follows the slider; one undo step covers the whole drag
  let openingFrom = null;
  $('sel-open').addEventListener('input', (e) => {
    if (!openingFrom) openingFrom = state.elements;
    state.elements = openAs(Number(e.target.value));
    $('sel-open-value').textContent = `${e.target.value}${M.doorSwing(openingDoors()[0]).unit}`;
    draw();
  });
  $('sel-open').addEventListener('change', (e) => {
    const next = openAs(Number(e.target.value));
    if (openingFrom) state.elements = openingFrom;
    openingFrom = null;
    commit(next);
    refreshInspector();
  });

  /* ---------- where an item stands ---------- */

  const withoutRest = (el) => { const { sits, hung, lift, liftSet, ...rest } = el; return rest; };
  $('sel-on-floor').addEventListener('click', () => { updateSelected((el) => withoutRest(el)); refreshInspector(); });
  $('sel-on-top').addEventListener('click', () => {
    const el = only();
    if (!el) return;
    const others = visible().filter((o) => o.id !== el.id);
    const pts = [el.c, ...G.rectCorners(el.c, el.w * 0.4, el.h * 0.4, el.angle || 0)];
    let best = null, top = 0;
    for (const o of others) {
      if (!M.BOXED.includes(o.type) || M.isGround(o) || o.sits === el.id || o.hung || !G.pointInPolygon(el.c, M.outline(o))) continue;
      const t = topOf(o, pts);
      if (t > top) { top = t; best = o; }
    }
    if (!best || top < 0.05) { say('Move it over a table, shelf or other piece first, then try again.'); return; }
    updateSelected((e) => ({ ...withoutRest(e), lift: Math.round(top * 1000) / 1000, sits: best.id }));
    say(`Now on top of ${nameOf(best).toLowerCase()}.`);
    refreshInspector();
  });
  $('sel-on-ceiling').addEventListener('click', () => {
    const el = only();
    if (!el) return;
    const tall = heightOf(el);
    const lift = Math.max(0, Math.round((wallHeight() - tall) * 1000) / 1000);
    updateSelected((e) => ({ ...withoutRest(e), lift, hung: true }));
    say(`Hung from the ceiling, ${lengthText(wallHeight())} up.`);
    refreshInspector();
  });

  /* ---------- mouldings, cabinet fittings and door styles ---------- */
  const TRIM_FIELDS = [['sel-base', 'baseboard'], ['sel-crown', 'crown'], ['sel-wall-trim', 'wallTrim'], ['sel-trim-colour', 'trimColour']];
  const CABINETS = ['kbase', 'ksink', 'kcorner', 'ktower', 'basecab', 'cornercab', 'drawerbase', 'sinkbase', 'hobbase', 'doublesink', 'wallcab', 'glasscab', 'pantry', 'larder4', 'openlarder', 'larderwall',
    'pantrywall', 'ovenwall', 'builtinshelves', 'bookshelf', 'fridgesurround', 'sideboard', 'cabinet', 'dresser', 'vanity', 'drawervanity', 'nightstand', 'shakerisland', 'kunit', 'kisland', 'kpantry', 'kfridge'];
  // everything whose doors and drawers are drawn as fronts, so the style of them can be chosen
  const FRONTED = ['kbase', 'ksink', 'kcorner', 'ktower', 'wardrobe', 'sliding', 'dresser', 'windowseatstore', 'sideboard', 'cabinet', 'sinkbase', 'hobbase', 'drawerbase', 'oventower',
    'fridgesurround', 'builtinshelves', 'pantrywall', 'ovenwall', 'doublesink', 'drawervanity', 'stairbunk', 'waterfall', 'larder4', 'openlarder',
    'larderwall', 'shakerisland', 'kunit', 'kisland', 'kpantry', 'kfridge', 'bar', 'filing', 'counter', 'l', 'island', 'basecab', 'wallcab', 'pantry', 'cornercab', 'basin',
    'basins', 'basinrect', 'basinsrect', 'builtinvanity', 'builtinvanityl', 'floatvanity', 'cornervanity', 'vanitytower'];
  const SHELVES = ['kshelf', 'bookshelf', 'builtinshelves', 'brassshelves', 'oakshelves', 'niche', 'seatshelves', 'cart'];
  function refreshFinishes(chosen) {
    const all = (list) => chosen.length > 0 && chosen.every((el) => M.BOXED.includes(el.type) && list.includes(el.style));
    const same = (key) => (chosen.every((el) => el[key] === chosen[0][key]) ? chosen[0][key] || '' : '');
    $('sel-cab-row').hidden = !all(CABINETS);
    $('sel-front-row').hidden = !(chosen.length && chosen.every((el) => M.BOXED.includes(el.type) && FRONTED.includes(el.style || el.type)));
    if (!$('sel-front-row').hidden) $('sel-front').value = same('front');
    const part = (el) => ['filler', 'garage'].includes((el.unit || {}).front);
    const onWall = (el) => (el.unit || {}).kind === 'wall';
    // wall cabinets take end panels too, but have no toe kick; the drawn-to-fit ones only
    $('sel-build-row').hidden = !all(['kunit', 'kbase', 'ksink']) || chosen.some((el) => part(el) || (onWall(el) && el.style !== 'kunit'));
    $('sel-toe-row').hidden = chosen.some(onWall);
    const topped = (el) => el.style === 'kisland' || window.Kitchen.topped(el);
    $('sel-counter-row').hidden = !(chosen.length && chosen.every(topped));
    if (!$('sel-counter-row').hidden) {
      for (const [id, key] of COUNTER) $(id).value = same(key);
      for (const row of $('sel-counter-row').querySelectorAll('.sel-run')) row.hidden = chosen.some((el) => el.style !== 'kunit');
    }
    if (!$('sel-build-row').hidden) for (const [id, key] of BUILD.slice(1)) $(id).value = same(key);
    $('sel-door-fit-row').hidden = $('sel-front-row').hidden;
    if (!$('sel-door-fit-row').hidden) $('sel-door-fit').value = same('doorFit');
    $('sel-cloth-row').hidden = !(chosen.length && chosen.every((el) => window.Redrawn.SOFT.includes(window.Redrawn.own(el)) || ((el.type === 'sofa' || el.type === 'furniture') && window.Redrawn.SOFT.includes(el.type === 'sofa' ? 'sofa' : el.style))));
    if (!$('sel-cloth-row').hidden) $('sel-cloth').value = same('upholstery');
    $('sel-styled-row').hidden = !all(SHELVES) || (all(['kshelf']) && chosen.some((el) => el.items));
    refreshThingsOn(all(['kshelf']) ? chosen : []);
    $('sel-styled-words').textContent = all(['kshelf']) ? 'Plates, jars and plants on the shelves' : 'Books and art on the shelves';
    $('sel-leaf-row').hidden = !(chosen.length && chosen.every((el) => el.type === 'door' && el.style !== 'garage' && el.style !== 'accordion' && el.style !== 'revolving'));
    const hung = chosen.length > 0 && chosen.every((el) => el.style === 'curtain' && ['drapes', 'rod'].includes((el.unit && el.unit.curtain && el.unit.curtain.kind) || 'drapes'));
    $('sel-rod-row').hidden = $('sel-rod-colour-row').hidden = !hung;
    const blinds = chosen.length > 0 && chosen.every((el) => el.style === 'curtain' && window.Curtains.DEPTH[window.Curtains.optionsOf(el).kind]);
    $('sel-mount-row').hidden = !blinds;
    if (blinds) $('sel-mount').value = chosen.every((el) => window.Curtains.optionsOf(el).mount === 'inside') ? 'inside' : '';
    if (hung) {
      const rod = (el, key, usual) => (el.unit && el.unit.curtain && el.unit.curtain[key]) || usual;
      for (const [id, key, usual] of [['sel-rod', 'finial', 'ball'], ['sel-rod-colour', 'metal', 'brass']]) $(id).value = chosen.every((el) => rod(el, key, usual) === rod(chosen[0], key, usual)) ? rod(chosen[0], key, usual) : '';
    }
    if (!$('sel-cab-row').hidden) { $('sel-cab').value = same('cab'); $('sel-cab-colour').value = same('cabColour'); showCabLib(same('cabLib')); }
    if (!$('sel-styled-row').hidden) $('sel-styled').checked = chosen.every((el) => el.styled !== false);
    if (!$('sel-leaf-row').hidden) $('sel-leaf').value = same('leaf');
    refreshHardware(chosen);
    refreshUnit(chosen);
    refreshIsle(chosen);
    refreshCold(chosen);
    refreshDine(chosen);
  }

  /* Choosing what stands on floating shelves, one thing at a time. */
  function refreshThingsOn(chosen) {
    const S = window.ShelfItems, el = chosen[0];
    $('sel-items-row').hidden = !el;
    if (!el) return;
    const list = el.items || [], over = el.items ? window.Kitchen.shelfSpace(el).over : [];
    const named = (key) => (S.LIST.find((i) => i.key === key) || { name: key }).name;
    $('sel-items').replaceChildren(...list.map((key, n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${named(key)} ×`;
      b.setAttribute('aria-label', `Take off ${named(key)}`);
      b.addEventListener('click', () => setItems(list.filter((_, i) => i !== n)));
      return b;
    }));
    $('sel-items-note').textContent = over.length ? `No room for: ${over.map(named).join(', ')}. Make the shelf wider, add a board or space them further apart.`
      : !el.items ? 'These are the usual things. Add one to choose your own.' : list.length ? '' : 'The shelves are empty.';
    const add = $('sel-items-add');
    if (!add.options.length) {
      add.appendChild(new Option('Choose a thing…', ''));
      for (const group of [...new Set(S.LIST.map((i) => i.group))]) {
        const g = document.createElement('optgroup');
        g.label = group;
        g.append(...S.LIST.filter((i) => i.group === group).map((i) => new Option(i.name, i.key)));
        add.appendChild(g);
      }
    }
    add.value = '';
    $('sel-items-usual').hidden = !el.items;
    $('sel-items-clear').hidden = !!el.items && !el.items.length;
  }
  function setItems(items) {
    updateSelected((el) => {
      const { items: had, ...rest } = el;
      return items ? { ...rest, items } : rest;
    });
    refreshInspector();
  }
  $('sel-items-add').addEventListener('change', (e) => { const el = lead(); if (el && e.target.value) setItems([...(el.items || []), e.target.value]); });
  $('sel-items-clear').addEventListener('click', () => setItems([]));
  $('sel-items-usual').addEventListener('click', () => setItems(null));

  /* Handles, cabinet texture and the spacing of shelves. */
  const HW = [['sel-pull-style', 'pullStyle'], ['sel-pull-size', 'pullSize'], ['sel-pull-at', 'pullAt'], ['sel-pull-texture', 'pullTexture'], ['sel-pulls', 'pulls'], ['sel-cab-mat', 'cabMat']];
  const BUILD = [['sel-door-fit', 'doorFit'], ['sel-toe', 'toe'], ['sel-ends', 'ends']];
  const COUNTER = [['sel-counter', 'counter'], ['sel-edge', 'edge'], ['sel-over', 'over'], ['sel-splash', 'splash']];
  const PLATE = [['sel-canopy', 'canopy'], ['sel-canopy-size', 'canopySize'], ['sel-canopy-finish', 'canopyFinish']];
  /* The space above each shelf in metres, bottom first, and the room there is for them all. */
  function gapsOf(el) {
    const s = probe(el).shelves;
    if (!s) return null;
    const own = Array.isArray(el.gaps) && el.gaps.length === s.n ? el.gaps : Array(s.n).fill(1);
    const sum = own.reduce((a, b) => a + b, 0);
    return { ...s, gaps: own.map((g) => (g / sum) * s.total) };
  }
  /* A ground height point or a level area: its height is shown as its name on the plan. */
  const marksGround = (el) => el.style === 'levelpoint' || el.style === 'terrace';
  $('sel-level').addEventListener('change', () => {
    const typed = readSigned($('sel-level').value);
    if (typed === null) { say('That is not a height. Try something like -4\' or 1.2 m.'); refreshInspector(); return; }
    const z = Math.max(-window.Grade.LIMIT, Math.min(window.Grade.LIMIT, typed));
    updateSelected((e) => (marksGround(e) ? { ...e, level: Math.round(z * 1000) / 1000, label: signedLength(z), showName: true } : e));
  });
  $('sel-tied').addEventListener('change', () => {
    const tied = $('sel-tied').value;
    updateSelected((e) => { if (!ofLand(e)) return e; const { tied: had, ...rest } = e; return tied ? { ...rest, tied } : rest; });
  });
  const ofLand = (el) => el.type === 'furniture' && !!window.Terrain && window.Terrain.OF_LAND.includes(el.style);
  function refreshHardware(chosen) {
    const boxed = chosen.length > 0 && chosen.every((el) => M.BOXED.includes(el.type) && !window.Stairs.is(el));
    const same = (key) => (chosen.every((el) => el[key] === chosen[0][key]) ? chosen[0][key] || '' : '');
    const handles = boxed && chosen.every((el) => probe(el).handles > 0);
    $('sel-hw-row').hidden = !handles;
    if (handles) for (const [id, key] of HW) $(id).value = same(key);
    const hung = chosen.length > 0 && chosen.every((el) => probe(el).plates > 0);
    $('sel-level-row').hidden = !(chosen.length && chosen.every(marksGround));
    if (!$('sel-level-row').hidden) $('sel-level').value = chosen.every((el) => el.level === chosen[0].level) ? signedLength(chosen[0].level || 0) : '';
    $('sel-tied-row').hidden = !(state.lot && chosen.length && chosen.every(ofLand));
    if (!$('sel-tied-row').hidden) $('sel-tied').value = chosen.every((el) => el.tied === 'house') ? 'house' : '';
    refreshSwitchRow();
    $('sel-canopy-row').hidden = !hung;
    if (hung) for (const [id, key] of PLATE) $(id).value = same(key);
    const shelves = boxed && chosen.every((el) => probe(el).shelves) ? gapsOf(chosen[0]) : null;
    $('sel-gaps-row').hidden = !shelves;
    if (!shelves) return;
    $('sel-shelf-n-row').hidden = shelves.fixed;
    $('sel-shelf-n').replaceChildren(...[...new Set([1, 2, 3, 4, 5, 6, 7, 8, shelves.n])].sort((a, b) => a - b).map((n) => new Option(String(n), String(n))));
    $('sel-shelf-n').value = String(shelves.n);
    $('sel-gaps').hidden = $('sel-gaps-even').hidden = shelves.n < 2;
    $('sel-gaps').replaceChildren(...shelves.gaps.map((g, i) => {
      const input = control('input', { type: 'text', value: lengthText(g), inputMode: 'text' });
      input.addEventListener('change', () => setGap(i, U.parseLength(input.value.trim(), state.units)));
      const label = control('label', { textContent: i === shelves.n - 1 ? 'Top space' : i === 0 ? 'Bottom space' : `Space ${i + 1} from the bottom` });
      label.append(input);
      return label;
    }).reverse()); // top first, as they are seen
  }
  /* One space made the size typed; the others share what is left, in the proportions they had. */
  function setGap(i, value) {
    const el = lead(), now = el && gapsOf(el);
    if (!now) return;
    const most = now.total - (now.n - 1) * 0.08;
    if (!(value >= 0.08 && value <= most + 0.0005)) {
      say(`A space here can be from ${lengthText(0.08)} to ${lengthText(most)}. Make the piece taller for more room.`);
      refreshInspector();
      return;
    }
    const others = now.gaps.reduce((a, g, n) => (n === i ? a : a + g), 0);
    const gaps = now.gaps.map((g, n) => Math.round((n === i ? value : (g / others) * (now.total - value)) * 10000) / 10000);
    updateSelected((e) => ({ ...e, gaps }));
    refreshInspector();
  }
  $('sel-shelf-n').addEventListener('change', (e) => {
    updateSelected((el) => { const { gaps, ...rest } = el; return { ...rest, shelfCount: Number(e.target.value) }; });
    refreshInspector();
  });
  $('sel-gaps-even').addEventListener('click', () => { updateSelected((el) => { const { gaps, ...rest } = el; return rest; }); refreshInspector(); });

  /* A cabinet's or island's own choices, shown when everything picked is the same sort of piece. */
  const FRONTS = {
    base: [['drawers', 'Drawers'], ['doors', 'Doors'], ['wide', 'Wide doors'], ['combo', 'Drawer over doors']],
    wall: [['doors', 'Doors'], ['wide', 'Wide doors'], ['glass', 'Glass doors'], ['open', 'Open shelves']],
    tall: [['combo', 'Drawers below, doors above'], ['doors', 'Doors below and above'], ['shelves', 'Drawers below, open shelves above'], ['pullout', 'Pull-out pantry'], ['fridge', 'Hidden fridge and freezer']],
  };
  /* The widths cabinets are sold in, in inches, for each sort of piece. */
  const SOLD = { base: [9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48], wall: [9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42],
    tall: [12, 15, 18, 24, 30, 36, 48, 60, 72, 96], filler: [1, 2, 3, 4, 6, 9], garage: [18, 24, 30, 36] };
  function refreshUnit(chosen) {
    const first = chosen[0], kind = first && first.style === 'kunit' && ((first.unit || {}).kind || 'base');
    const all = !!kind && chosen.every((el) => el.style === 'kunit' && ((el.unit || {}).kind || 'base') === kind);
    $('sel-unit-row').hidden = !all;
    if (!all) return;
    const s = first.unit || {}, front = s.front || (kind === 'tall' ? 'combo' : kind === 'wall' ? 'doors' : 'drawers');
    const part = front === 'filler' || front === 'garage';
    const inches = (m) => Math.round((m / U.INCH) * 10) / 10;
    const named = (n) => (state.units === 'ft' ? `${n}\u2033` : `${+(n * U.INCH * 100).toFixed(1)} cm (${n}\u2033)`);
    const now = inches(first.w), sold = SOLD[part ? front : kind];
    $('unit-width').replaceChildren(...(sold.includes(now) ? sold : [...sold, now].sort((a, b) => a - b)).map((n) => new Option(named(n), n)));
    $('unit-width').value = String(now);
    $('unit-front-row').hidden = part;
    $('unit-inside-row').hidden = part || kind === 'wall' || !['doors', 'wide', 'combo'].includes(front) || !!s.sink;
    $('unit-inside').value = s.inside || '';
    $('unit-front').replaceChildren(...FRONTS[kind].map(([value, name]) => new Option(name, value)));
    $('unit-front').value = front;
    $('unit-drawers-row').hidden = !(kind === 'base' ? front === 'drawers' : kind === 'tall' && (front === 'combo' || front === 'shelves'));
    $('unit-drawers').value = s.drawers || 3;
    $('unit-sink-row').hidden = kind !== 'base' || part;
    $('unit-sink').value = s.sink || '';
    $('unit-split-row').hidden = $('unit-ovens-row').hidden = kind !== 'tall' || front === 'pullout' || front === 'fridge';
    $('unit-split').value = lengthText(s.split || 0.9);
    $('unit-ovens').checked = !!s.ovens;
    $('unit-open-row').hidden = front === 'open' || front === 'filler';
    $('unit-open').checked = !!s.open;
  }
  /* Where the chairs go: round tables by how much of the edge they take up, long ones side by side. */
  const roundTable = (el) => (el.style === 'dine' ? window.Dining.options(el).base && window.Dining.options(el).seats > 0 : el.style === 'chairs' && !!el.round);
  const longTable = (el) => el.style === 'chairs' && !el.round;
  const SIDES = ['top', 'bottom', 'left', 'right'];
  function refreshSeating(chosen) {
    const round = chosen.length > 0 && chosen.every((el) => roundTable(el) && !el.noChairs);
    const sides = chosen.length > 0 && chosen.every((el) => longTable(el) && !el.noChairs);
    $('sel-seat-round').hidden = !round;
    $('sel-seat-sides').hidden = !sides;
    if (round) {
      const s = chosen[0].seating || {};
      $('seat-n-row').hidden = !chosen.every((el) => el.style === 'chairs');
      $('seat-n').value = Number.isInteger(s.n) ? s.n : 4;
      $('seat-spread').value = s.spread || 360;
      $('seat-at').value = s.at || 0;
      $('seat-at-value').textContent = `${s.at || 0}\u00b0`;
    }
    if (sides) {
      const { count, cap } = M.tableSeats(chosen[0]);
      for (const side of SIDES) {
        $(`seat-${side}`).replaceChildren(...Array.from({ length: cap[side] + 1 }, (_, n) => new Option(n ? String(n) : 'None', String(n))));
        $(`seat-${side}`).value = String(count[side]);
      }
    }
  }
  for (const key of ['n', 'spread', 'at', ...SIDES]) {
    $(`seat-${key}`).addEventListener('change', (e) => {
      commit(state.elements.map((el) => (selected.has(el.id) ? { ...el, seating: { ...el.seating, [key]: Number(e.target.value) } } : el)));
      refreshInspector();
    });
  }
  /* A desk or table and its chairs, each sized on its own; the overall size above follows. */
  const TOP = ['w', 'd', 'chair'];
  function refreshTop(chosen) {
    const el = chosen.length === 1 ? chosen[0] : null;
    const top = el && M.topSize(el), chair = el && M.chaired(el) ? M.chairSize(el) : null;
    $('sel-top-row').hidden = !top && !chair;
    if (!top && !chair) return;
    $('top-w-row').hidden = !top;
    $('top-d-row').hidden = !top || !top.d;
    $('top-chair-row').hidden = !chair;
    if (top) { $('top-w').value = lengthText(top.w); if (top.d) $('top-d').value = lengthText(top.d); }
    if (chair) $('top-chair').value = lengthText(chair);
  }
  for (const key of TOP) {
    $(`top-${key}`).addEventListener('change', (e) => {
      const value = U.parseLength(e.target.value.trim(), state.units), [low, high] = key === 'chair' ? [0.2, 0.9] : [0.2, 6];
      if (!(value >= low && value <= high)) say(`Type a size between ${lengthText(low)} and ${lengthText(high)}.`);
      else commit(state.elements.map((el) => (selected.has(el.id) ? M.sizeSeating(el, { [key]: value }) : el)));
      refreshInspector();
    });
  }
  function refreshDine(chosen) {
    refreshSeating(chosen);
    refreshTop(chosen);
    const all = chosen.length > 0 && chosen.every((el) => el.style === 'dine');
    $('sel-dine-row').hidden = !all;
    if (!all) return;
    const picks = chosen.map(window.Dining.options), tables = picks.every((o) => o.base);
    for (const label of $('sel-dine-row').querySelectorAll('.dine-table')) label.hidden = !tables;
    for (const key of ['base', 'top', 'finish', 'seats', 'chair']) {
      $(`dine-${key}`).value = picks.every((o) => o[key] === picks[0][key]) ? String(picks[0][key]) : '';
    }
  }
  for (const [key, list] of [['base', window.Dining.BASES], ['top', window.Dining.TOPS], ['finish', window.Dining.FINISHES], ['chair', window.Dining.CHAIRS]]) {
    $(`dine-${key}`).replaceChildren(...list.map(([value, name]) => new Option(name, value)));
    $(`dine-${key}`).addEventListener('change', (e) => { setPiece('dine', key, e.target.value); refreshInspector(); });
  }
  $('dine-seats').replaceChildren(...window.Dining.SEATS.map((n) => new Option(n ? String(n) : 'Table only', String(n))));
  // the table keeps its size: chairs make the space it takes wider, and taking them all away narrows it
  $('dine-seats').addEventListener('change', (e) => {
    const seats = Number(e.target.value);
    commit(state.elements.map((el) => {
      if (!selected.has(el.id)) return el;
      const had = window.Dining.options(el).seats, grow = (!had && seats ? 0.6 : 0) - (had && !seats ? 0.6 : 0);
      return { ...el, dine: { ...el.dine, seats }, w: el.w + grow, h: el.h + grow };
    }));
    refreshInspector();
  });
  function refreshIsle(chosen) {
    const all = chosen.length > 0 && chosen.every((el) => el.style === 'kisland');
    $('sel-isle-row').hidden = !all;
    if (!all) return;
    const s = chosen[0].isle || {};
    $('isle-seat').value = lengthText(s.seat >= 0 ? s.seat : 0.3);
    $('isle-ends').value = s.ends || 'open';
    $('isle-join').value = s.join || '';
    $('isle-front').value = s.front || 'mix';
    $('isle-drawers-row').hidden = !['drawers', 'mix'].includes(s.front || 'mix');
    $('isle-drawers').value = s.drawers || 3;
    for (const key of ['sink', 'hob', 'open']) $(`isle-${key}`).checked = !!s[key];
    for (const key of ['appliance', 'applianceAt', 'finish']) $(`isle-${key}`).value = s[key] || '';
    $('isle-at-row').hidden = $('isle-finish-row').hidden = !s.appliance;
  }
  /* A fridge's and a pantry's own choices. */
  function refreshCold(chosen) {
    const all = (style) => chosen.length > 0 && chosen.every((el) => el.style === style);
    $('sel-fridge-row').hidden = !all('kfridge');
    const opens = all('kpantry') || all('kcorner');
    $('sel-pantry-row').hidden = !opens;
    const s = (chosen[0] && chosen[0].unit) || {};
    if (all('kfridge')) {
      $('fridge-finish').value = s.finish || 'steel';
      $('fridge-grip').value = s.grip || 'bar';
      for (const key of ['surround', 'water', 'open', 'panel', 'curve']) $(`fridge-${key}`).checked = !!s[key];
    }
    if (opens) $('pantry-open').checked = !!s.open;
    $('sel-shelf-row').hidden = !all('kshelf');
    if (all('kshelf')) { $('shelf-count').value = s.count || 3; $('shelf-bracket').value = s.bracket || 'hidden'; }
    $('sel-sink-row').hidden = !all('ksink');
    if (all('ksink')) {
      $('sink-type').value = s.type || 'under';
      for (const key of ['bowl', 'faucet', 'tap', 'corner']) $(`sink-${key}`).value = s[key] || '';
      for (const [id, key] of [['sink-width', 'sinkW'], ['sink-depth', 'sinkD']]) $(id).value = s[key] ? lengthText(s[key]) : '';
    }
    const dish = chosen.length > 0 && chosen.every((el) => el.style === 'kbase' && (el.unit || {}).type === 'dishwasher');
    $('sel-dish-row').hidden = !dish;
    if (dish) { $('dish-look').value = s.look || ''; $('dish-finish').value = s.finish || 'steel'; $('dish-open').checked = !!s.open; }
  }
  // one choice on every picked piece; an empty one is stored as nothing at all
  const setPiece = (field, key, value) => commit(state.elements.map((el) => {
    if (!selected.has(el.id)) return el;
    const set = { ...el[field] };
    if (value === undefined || value === '' || value === false) delete set[key]; else set[key] = value;
    return { ...el, [field]: set };
  }));
  for (const [id, field, key] of [['unit-front', 'unit', 'front'], ['unit-sink', 'unit', 'sink'], ['unit-inside', 'unit', 'inside'], ['isle-ends', 'isle', 'ends'], ['isle-join', 'isle', 'join'], ['isle-front', 'isle', 'front'], ['isle-appliance', 'isle', 'appliance'], ['isle-applianceAt', 'isle', 'applianceAt'], ['isle-finish', 'isle', 'finish'], ['fridge-finish', 'unit', 'finish'], ['fridge-grip', 'unit', 'grip'], ['sink-type', 'unit', 'type'], ['sink-corner', 'unit', 'corner'], ['sink-bowl', 'unit', 'bowl'], ['sink-faucet', 'unit', 'faucet'], ['sink-tap', 'unit', 'tap'], ['dish-look', 'unit', 'look'], ['dish-finish', 'unit', 'finish'], ['shelf-bracket', 'unit', 'bracket'], ['robe-doors', 'unit', 'doors']]) {
    $(id).addEventListener('change', (e) => { setPiece(field, key, e.target.value); refreshInspector(); });
  }
  $('robe-width').addEventListener('change', (e) => {
    const w = Number(e.target.value) * U.INCH;
    commit(state.elements.map((el) => (selected.has(el.id) ? { ...el, w } : el)));
    refreshInspector();
  });
  $('unit-width').addEventListener('change', (e) => {
    const w = Number(e.target.value) * U.INCH;
    commit(state.elements.map((el) => (selected.has(el.id) ? { ...el, w } : el)));
    refreshInspector();
  });
  $('shelf-count').addEventListener('change', (e) => { setPiece('unit', 'count', Number(e.target.value)); refreshInspector(); });
  for (const [id, field] of [['unit-drawers', 'unit'], ['isle-drawers', 'isle']]) $(id).addEventListener('change', (e) => setPiece(field, 'drawers', Number(e.target.value)));
  for (const [id, field, key] of [['unit-ovens', 'unit', 'ovens'], ['unit-open', 'unit', 'open'], ['isle-sink', 'isle', 'sink'], ['isle-hob', 'isle', 'hob'], ['isle-open', 'isle', 'open'], ['fridge-surround', 'unit', 'surround'], ['fridge-water', 'unit', 'water'], ['fridge-open', 'unit', 'open'], ['fridge-panel', 'unit', 'panel'], ['fridge-curve', 'unit', 'curve'], ['pantry-open', 'unit', 'open'], ['dish-open', 'unit', 'open']]) {
    $(id).addEventListener('change', (e) => setPiece(field, key, e.target.checked));
  }
  for (const [id, key] of [['sink-width', 'sinkW'], ['sink-depth', 'sinkD']]) {
    $(id).addEventListener('change', (e) => {
      const typed = e.target.value.trim(), value = typed ? U.parseLength(typed, state.units) : 0;
      if (typed && !(value >= 0.2 && value <= 1.6)) { say('Type a sink size such as 30" or 75 cm, or leave it empty to fit the cabinet.'); refreshInspector(); return; }
      setPiece('unit', key, value);
      refreshInspector();
    });
  }
  $('unit-split').addEventListener('change', (e) => {
    const value = U.parseLength(e.target.value.trim(), state.units);
    if (!(value >= 0.4 && value <= 1.6)) { say('Type how high the lower section goes, such as 36" or 90 cm.'); refreshInspector(); return; }
    setPiece('unit', 'split', value);
  });
  // a longer overhang makes the top deeper; the cupboards stay where they are
  $('isle-seat').addEventListener('change', (e) => {
    const typed = e.target.value.trim(), value = /^0\s*("|in|cm|m|')?$/.test(typed) ? 0 : U.parseLength(typed, state.units);
    if (!(value >= 0 && value <= 0.8)) { say('Type how far the top overhangs for seating, such as 12" or 30 cm (0 for none).'); refreshInspector(); return; }
    commit(state.elements.map((el) => {
      if (!selected.has(el.id)) return el;
      const s = el.isle || {}, grow = value - (s.seat >= 0 ? s.seat : 0.3);
      return { ...el, isle: { ...s, seat: value }, h: el.h + grow, c: G.add(el.c, G.rotate({ x: 0, y: grow / 2 }, el.angle || 0)) };
    }));
    refreshInspector();
  });
  // one field on everything selected; the usual choice is stored as nothing at all
  /* A countertop runs on across joined cabinets, so a choice for it goes to the whole run. */
  const reach = (key) => (window.Kitchen.TOP_KEYS.includes(key) ? window.Kitchen.runOf(window.Kitchen.joins(state.elements), selected) : selected);
  const setFinish = (key, value, ids = reach(key)) => commit(state.elements.map((el) => {
    if (!ids.has(el.id)) return el;
    const next = { ...el };
    if (value === '' || value === undefined) delete next[key]; else next[key] = value;
    if (key === 'cabColour' || key === 'cabMat') delete next.cabLib; // a plain colour or texture takes over
    return next;
  }));
  const showCabLib = (id) => {
    const entry = id && window.MatLib.get(id);
    $('sel-cab-lib').textContent = entry ? entry.name : 'Choose cabinet material from library…';
    $('sel-cab-lib').setAttribute('aria-label', `Cabinet material from the library${entry ? `: ${entry.name}` : ''}`);
  };
  /* A cabinet finish from the material library; its colour and nearest texture are kept too, for older copies. */
  $('sel-cab-lib').addEventListener('click', () => {
    const first = state.elements.find((el) => selected.has(el.id));
    window.MatPick.open({ current: first?.cabLib || '', title: 'Cabinet material',
      onPick: (entry) => commit(state.elements.map((el) => (selected.has(el.id)
        ? { ...el, cabColour: entry.colour, cabMat: entry.kind, cabLib: entry.id } : el))) });
  });
  $('sel-cloth').addEventListener('change', (e) => setFinish('upholstery', e.target.value));
  $('sel-cab-colour').replaceChildren(...window.Schedule.COLOURS.map(([value, name]) => new Option(name, value)));
  for (const [id, key] of [['sel-cab', 'cab'], ...HW, ...PLATE, ['sel-leaf', 'leaf'], ['sel-cab-colour', 'cabColour'], ['sel-front', 'front'], ...BUILD, ...COUNTER]) $(id).addEventListener('change', (e) => setFinish(key, e.target.value));
  for (const [id, key] of [['sel-rod', 'finial'], ['sel-rod-colour', 'metal']]) {
    $(id).addEventListener('change', (e) => commit(state.elements.map((el) => (selected.has(el.id)
      ? { ...el, unit: { ...el.unit, curtain: { ...((el.unit && el.unit.curtain) || { kind: 'drapes' }), [key]: e.target.value } } } : el))));
  }
  $('sel-mount').addEventListener('change', (e) => {
    const inside = e.target.value === 'inside';
    let why = '';
    commit(state.elements.map((el) => {
      if (!selected.has(el.id) || el.style !== 'curtain') return el;
      const fit = window.Mesh3D.insideMount(el, state.elements, state.wallThickness, climb());
      if (inside) { why = why || fit.why || ''; return fit.el || el; }
      const { mount, ...rest } = window.Curtains.optionsOf(el);
      const next = { ...el, unit: { ...el.unit, curtain: rest } };
      if (mount !== 'inside' || !fit.window) return next;
      // back out on the wall face, a little larger than the window all round
      const host = window.Mesh3D.insideMount(el, state.elements, state.wallThickness, climb()), w = fit.window;
      const inward = { x: -Math.sin(el.angle || 0), y: Math.cos(el.angle || 0) }, mid = G.mid(w.a, w.b);
      return { ...next, w: G.dist(w.a, w.b) + 0.1, h: 0.1, c: G.add(mid, G.mul(inward, (state.wallThickness || 0.15) / 2 + 0.07)),
        lift: Math.max(0, host.el.lift - 0.07), tall: host.el.tall + 0.2 };
    }));
    if (why) say(why);
    refreshInspector();
  });
  $('sel-styled').addEventListener('change', (e) => setFinish('styled', e.target.checked ? undefined : false));
  for (const [id, key] of TRIM_FIELDS) {
    $(id).addEventListener('change', (e) => onRooms((el) => {
      // an older plan's unticked mouldings box becomes the two choices it stood for
      if (el.mouldings === false) { el.crown = el.crown || 'none'; el.wallTrim = el.wallTrim || 'none'; delete el.mouldings; }
      if (e.target.value === '') delete el[key]; else el[key] = e.target.value;
      return el;
    }));
  }

  /* ---------- the person's own materials ---------- */

  const projectMaterials = () => window.MatPick.project({
    materials: () => state.materials || [],
    /* `was` and `now` are the colour an edited material had and has: wherever it was used in that colour, it follows. */
    save(materials, edited) {
      if (viewOnly) { refuseChange(); return false; }
      state.materials = window.MatLib.clean(materials);
      useMaterials();
      if (edited && edited.was !== edited.now) {
        const floors = window.MatPick.recolour({ elements: state.elements, floors: state.floors }, edited);
        commit(floors.elements, state.layers, { floors: floors.floors });
      } else { noteChange(); changed(); }
      saveSoon();
      refreshInspector();
      return true;
    },
    uses: (id) => JSON.stringify(Fl.everything(state)).split(`"${id}"`).length - 1,
  });

  /* ---------- ceilings ---------- */

  const hasWalls = (e) => ['room', 'wall', 'curve'].includes(e.type);
  const showLib = (button, id, none, label) => {
    const entry = id && window.MatLib.get(id);
    $(button).textContent = entry ? entry.name : none;
    $(button).setAttribute('aria-label', `${label} material from the library${entry ? `: ${entry.name}` : ''}`);
  };
  /* The finishes of the walls and ceilings of what is selected. */
  function refreshSurfaces(items) {
    const walls = items.filter(hasWalls), rooms = items.filter((e) => e.type === 'room');
    const same = (list, key) => (list.length && list.every((e) => e[key] === list[0][key]) ? list[0][key] || '' : '');
    $('sel-walls-row').hidden = !walls.length;
    $('sel-wall-paint').value = same(walls, 'wallFill');
    showLib('sel-wall-lib', same(walls, 'wallLib'), 'Choose wall material from library…', 'Wall');
    showLib('sel-ceiling-lib', same(rooms, 'ceilingLib'), 'Choose ceiling material from library…', 'Ceiling');
    // tiles or brick: what the first tiled one has, and only its fields once there is one
    const own = walls.find((e) => e.wallLay)?.wallLay, tiles = window.Flooring.wallSpec(own);
    $('sel-tile').value = tiles && walls.every((e) => e.wallLay?.preset === own.preset) ? own.preset : '';
    for (const row of document.querySelectorAll('.sel-tiled')) row.hidden = !tiles;
    if (!tiles) return;
    $('sel-tile-colour').value = tiles.colour;
    $('sel-tile-grout').value = tiles.grout;
    $('sel-tile-height').value = tiles.height ? String(tiles.height) : '';
    $('sel-tile-w').value = lengthText(tiles.w);
    $('sel-tile-l').value = lengthText(tiles.l);
  }
  const onWalls = (change) => commit(state.elements.map((el) => (hasWalls(el) && selected.has(el.id) ? change({ ...el }) : el)));
  $('sel-wall-paint').addEventListener('change', (e) => onWalls((el) => {
    delete el.wallLib; // a plain colour takes over from a material
    if (e.target.value) el.wallFill = e.target.value; else delete el.wallFill;
    return el;
  }));
  $('sel-tile').append(...Object.entries(window.Flooring.WALLS).map(([value, kind]) => new Option(kind.name, value)));
  $('sel-tile').addEventListener('change', (e) => onWalls((el) => {
    // another kind of tile starts from its own colours and sizes, up to the same height
    if (e.target.value) el.wallLay = { preset: e.target.value, ...(el.wallLay?.height && { height: el.wallLay.height }) };
    else delete el.wallLay;
    return el;
  }));
  for (const [id, key] of [['sel-tile-colour', 'colour'], ['sel-tile-grout', 'grout'], ['sel-tile-height', 'height'], ['sel-tile-w', 'w'], ['sel-tile-l', 'l']]) {
    $(id).addEventListener('change', (e) => {
      const typed = e.target.value.trim(), length = key === 'w' || key === 'l';
      const value = !typed ? 0 : length ? U.parseLength(typed, state.units) : key === 'height' ? +typed : typed;
      onWalls((el) => {
        if (!el.wallLay) return el;
        const { [key]: old, ...rest } = el.wallLay;
        el.wallLay = value ? { ...rest, [key]: value } : rest;
        return el;
      });
      refreshInspector();
    });
  }

  /* A material for walls or a ceiling; its colour is kept too, so an older copy of the app still shows it. */
  for (const [button, lib, fill, title, on] of [['sel-wall-lib', 'wallLib', 'wallFill', 'Wall material', hasWalls], ['sel-ceiling-lib', 'ceilingLib', 'ceilingFill', 'Ceiling material', (e) => e.type === 'room']]) {
    $(button).addEventListener('click', () => {
      const first = state.elements.find((e) => selected.has(e.id) && on(e));
      window.MatPick.open({ current: first?.[lib] || '', title,
        onPick: (entry) => commit(state.elements.map((el) => (selected.has(el.id) && on(el) ? { ...el, [lib]: entry.id, [fill]: entry.colour } : el))) });
    });
  }

  function refreshCeiling(items) {
    refreshSurfaces(items);
    const rooms = items.filter((e) => e.type === 'room');
    $('sel-ceiling-row').hidden = !rooms.length;
    $('sel-ceiling-more').hidden = !rooms.length;
    $('sel-trim-row').hidden = !rooms.length || rooms.every((el) => el.zone);
    $('sel-floor-row').hidden = !rooms.length;
    $('sel-floor').value = rooms.length && rooms.every((el) => el.floor === rooms[0].floor) ? rooms[0].floor || '' : '';
    const laid = rooms.length && rooms.every((el) => el.floorLib === rooms[0].floorLib) && window.MatLib.get(rooms[0].floorLib);
    $('sel-floor-lib').hidden = !rooms.length;
    $('sel-floor-own').hidden = !rooms.length;
    $('sel-floor-own').textContent = rooms.length && rooms.every((el) => el.lay) ? 'Your floor: change it…' : 'Set out this floor your way…';
    $('sel-floor-lib').textContent = laid ? laid.name : 'Choose floor from library…';
    $('sel-floor-lib').setAttribute('aria-label', `Floor material from the library${laid ? `: ${laid.name}` : ''}`);
    $('sel-finish-row').hidden = !rooms.length;
    if (rooms.length) thicknessChoices($('sel-finish'), [0.01, 0.012, 0.019, 0.02, 0.03, 0.05], 'Usual for this floor',
      rooms.every((el) => el.finish === rooms[0].finish) ? rooms[0].finish : undefined);
    const chosen = [...selected].map(byId).filter(Boolean);
    const tops = chosen.length && chosen.every(hasTop);
    $('sel-slab-row').hidden = !tops;
    if (tops) thicknessChoices($('sel-top'), [0.02, 0.03, 0.04, 0.06, 0.1], 'Usual (4 cm)',
      chosen.every((el) => el.topThick === chosen[0].topThick) ? chosen[0].topThick : undefined);
    for (const [id, key] of TRIM_FIELDS) {
      const values = rooms.map((el) => el[key] || (el.mouldings === false && (key === 'crown' || key === 'wallTrim') ? 'none' : ''));
      $(id).value = values.every((v) => v === values[0]) ? values[0] || '' : '';
    }
    refreshFinishes(chosen);
    if (!rooms.length) return;
    // an open-plan area with no ceiling of its own shares the room's, so none is marked
    const kinds = new Set(rooms.map((r) => r.zone && !r.ceiling ? '' : window.Mesh3D.ceilingOf(r, R.floorKind && !(/^#[0-9a-f]{6}$/i.test(r.fill || '')) ? R.floorKind(r.label) : null)));
    for (const b of $('sel-ceiling').children) b.setAttribute('aria-pressed', String(kinds.size === 1 && kinds.has(b.dataset.ceiling)));
    const same = (key) => (rooms.every((r) => r[key] === rooms[0][key]) ? rooms[0][key] || '' : '');
    for (const [id, key] of CEILING_FIELDS) $(id).value = same(key);
    $('sel-double').checked = rooms.every((r) => r.double);
    $('sel-ceiling-name').textContent = rooms.every((r) => r.zone && !r.ceiling) ? 'Ceiling (the room\u2019s, until you pick one)' : 'Ceiling';
  }
  const CEILING_FIELDS = [['sel-ceiling-paint', 'ceilingFill'], ['sel-ceiling-trim', 'ceilingTrim'], ['sel-ceiling-size', 'ceilingSize'], ['sel-ceiling-depth', 'ceilingDepth']];
  const onRooms = (change) => commit(state.elements.map((el) => (el.type === 'room' && selected.has(el.id) ? change({ ...el }) : el)));
  for (const [id, key] of CEILING_FIELDS) {
    $(id).addEventListener('change', (e) => onRooms((el) => {
      if (key === 'ceilingFill') delete el.ceilingLib; // a plain colour takes over from a material
      if (!e.target.value) delete el[key];
      else el[key] = e.target.value.startsWith('#') ? e.target.value : Number(e.target.value);
      return el;
    }));
  }
  $('sel-double').addEventListener('change', (e) => {
    onRooms((el) => { if (e.target.checked) el.double = true; else delete el.double; return el; });
    say(e.target.checked ? 'Double height: it opens through the floor above. See it in 3D.' : 'Single height again.');
  });
  for (const b of $('sel-ceiling').children) {
    b.addEventListener('click', () => {
      commit(state.elements.map((el) => (el.type === 'room' && selected.has(el.id) ? { ...el, ceiling: b.dataset.ceiling } : el)));
      refreshInspector();
      say(b.dataset.ceiling === 'none' ? 'No ceiling: open to the sky.' : `${b.textContent} ceiling. Walk through in 3D to see it from inside.`);
    });
  }

  /* ---------- room names ---------- */

  $('sel-floor').replaceChildren(...[['', 'To suit the room’s name'], ['wood', 'Straight oak planks'], ['chevron', 'Chevron oak'], ['herringbone', 'Herringbone oak'],
    ['limestone', 'Limestone with dark insets'], ['paleoak', 'Pale oak planks'], ['marble', 'Polished marble'], ['tile', 'Square tile']].map(([value, name]) => new Option(name, value)));
  $('sel-floor').addEventListener('change', (e) => commit(state.elements.map((el) => {
    if (el.type !== 'room' || !selected.has(el.id)) return el;
    const { floor, floorLib, lay, ...rest } = el;
    return e.target.value ? { ...rest, floor: e.target.value } : rest;
  })));
  /* A floor from the material library. `floor` is kept as the nearest built-in one, for the drawing and older copies. */
  $('sel-floor-lib').addEventListener('click', () => {
    const room = state.elements.find((el) => el.type === 'room' && selected.has(el.id));
    window.MatPick.open({ current: room?.floorLib || '', show: 'Flooring', title: 'Floor material',
      onPick: (entry) => commit(state.elements.map((el) => (el.type === 'room' && selected.has(el.id)
        ? { ...el, floor: entry.plan || 'paleoak', floorLib: entry.id, lay: undefined } : el))) });
  });
  $('sel-floor-own').addEventListener('click', () => {
    const room = state.elements.find((el) => el.type === 'room' && selected.has(el.id));
    if (!room) return;
    window.FloorPick.open({ room, base: R.floorKind(room.label), units: state.units, onApply: (lay) => {
      commit(state.elements.map((el) => {
        if (el.type !== 'room' || !selected.has(el.id)) return el;
        const { floorLib, ...rest } = el; // a photographed floor gives way to the one set out
        return { ...rest, lay };
      }));
      refreshInspector();
    } });
  });
  /* A list of thicknesses, shown in the plan's units. */
  function thicknessChoices(select, sizes, usual, now) {
    const inches = (m) => `${Math.round((m / U.INCH) * 4) / 4}″`;
    const name = (m) => (state.units === 'ft' ? inches(m) : `${+(m * 100).toFixed(1)} cm`);
    const all = now && !sizes.includes(now) ? [...sizes, now] : sizes;
    select.replaceChildren(new Option(usual, ''), ...all.map((m) => new Option(name(m), m)));
    select.value = now || '';
  }
  for (const [id, key, fits] of [['sel-finish', 'finish', (el) => el.type === 'room'], ['sel-top', 'topThick', (el) => M.BOXED.includes(el.type)]]) {
    $(id).addEventListener('change', (e) => { const ids = reach(key); commit(state.elements.map((el) => {
      if (!ids.has(el.id) || !fits(el)) return el;
      const next = { ...el };
      if (e.target.value) next[key] = Number(e.target.value); else delete next[key];
      return next;
    })); });
  }

  /* ---------- floors ---------- */

  const UNDER_KEY = 'floorplan.under.v1';
  const showUnder = () => { try { return localStorage.getItem(UNDER_KEY) !== 'off'; } catch { return true; } };
  /* The floor under the one being drawn, shown faintly on the plan to line things up with. With that switched off,
     what runs up through this floor still shows: its stairs, columns, chimney and lift. */
  const THROUGH = /^(steelcolumn|chimney|lift)$/;
  function floorBelow() {
    if (state.floors.length < 2) return null;
    const floors = floorsNow(), i = floors.findIndex((f) => f.id === state.floor);
    if (i <= 0) return null;
    const below = M.visibleElements(floors[i - 1]);
    return showUnder() ? below : below.filter((e) => window.Stairs.is(e) || THROUGH.test(e.style || ''));
  }
  /* Move to another floor, or change the floors, with everything on screen following. */
  function goFloor(next, keep = false) {
    closePopups();
    selected.clear();
    if (keep) commit(next.elements, next.layers, next);
    else { Object.assign(state, next); changed(); }
  }
  const newFloor = (options, message) => {
    goFloor(Fl.add(state, { ...options, usual: wallHeight(), uid: M.uid, newLayer: M.newLayer }), true);
    renderFloors();
    say(message);
  };
  const elevationText = (m) => `${m < 0 ? '−' : ''}${lengthText(Math.abs(m)) || '0'}`;
  function renderFloors() {
    const floors = floorsNow(), at = Fl.levels(floors);
    const here = Math.max(0, floors.findIndex((f) => f.id === state.floor)), floor = floors[here];
    $('floors-summary').textContent = floors.length > 1 ? floor.name : 'Floors';
    $('floor-list').replaceChildren(...floors.map((f, i) => {
      const row = control('li', {});
      const pick = control('button', { type: 'button', className: i === here ? 'floor active' : 'floor' });
      pick.append(control('span', { textContent: f.name }), control('span', { textContent: `at ${elevationText(at[i])}` }));
      pick.addEventListener('click', () => { if (i === here) return; goFloor(Fl.switchTo(state, f.id, wallHeight())); renderFloors(); });
      row.append(pick);
      return row;
    }).reverse()); // the top floor is at the top
    $('floor-name').value = floor.name;
    $('floor-elev').value = floor.elev === undefined ? '' : elevationText(floor.elev);
    $('floor-elev').placeholder = `Automatic (${elevationText(at[here])})`;
    $('floor-height').value = lengthText(floor.height);
    $('floor-slab').value = lengthText(Fl.slabOf(floor));
    $('floor-delete').hidden = floor.id === Fl.GROUND;
    $('floor-under').checked = showUnder();
  }
  $('floors-menu').addEventListener('toggle', () => { if ($('floors-menu').open) { $('menu').open = false; $('layers-menu').open = false; renderFloors(); } });
  $('floor-above').addEventListener('click', () => newFloor({ copy: true }, 'New floor, with the walls and windows of the one below. Press Undo to take it back.'));
  $('floor-empty').addEventListener('click', () => newFloor({}, 'New empty floor. The floor below shows faintly.'));
  $('floor-basement').addEventListener('click', () => newFloor({ below: true, copy: true }, 'Basement added below, with the walls of the floor above it.'));
  $('floor-delete').addEventListener('click', () => {
    const name = floorsNow().find((f) => f.id === state.floor).name;
    if (!confirm(`Delete “${name}” and everything drawn on it?`)) return;
    goFloor(Fl.remove(state, state.floor, wallHeight()), true);
    renderFloors();
    say(`${name} deleted. Undo brings it back.`);
  });
  $('floor-under').addEventListener('change', (e) => { localStorage.setItem(UNDER_KEY, e.target.checked ? 'on' : 'off'); draw(); });
  const setFloor = (change) => {
    goFloor(Fl.set(state, state.floor, change, wallHeight()), true);
    renderFloors();
  };
  $('floor-name').addEventListener('change', (e) => setFloor({ name: e.target.value.trim().slice(0, 40) || 'Floor' }));
  for (const [id, key, lo, hi, hint] of [['floor-elev', 'elev', -100, 200, 'Type an elevation such as 10\' or -9\'.'],
    ['floor-height', 'height', 1.5, 8, 'A ceiling is between 1.5 m and 8 m (5\' to 26\').'], ['floor-slab', 'slab', 0.02, 1.5, 'Type a thickness such as 12" or 30 cm.']]) {
    $(id).addEventListener('change', (e) => {
      const typed = e.target.value.trim().replace('−', '-'), below = typed.startsWith('-');
      const size = typed ? U.parseLength(below ? typed.slice(1) : typed, state.units) : undefined;
      const value = size === undefined ? undefined : below ? -size : size;
      if (value === undefined ? key === 'height' : !(value >= lo && value <= hi)) { say(hint); renderFloors(); return; }
      setFloor({ [key]: value });
      // what hangs from the ceiling moves with it, and stairs keep their treads for the new climb
      if (key === 'height' && state.elements.some((el) => el.hung || el.reach || window.Stairs.is(el))) {
        state.elements = state.elements.map((el) => (el.hung ? { ...el, lift: Math.max(0, +(wallHeight() - heightOf(el)).toFixed(3)) } : el.reach ? reaching(el) : keepStair(el)));
        save();
        draw();
      }
    });
  }


  function refreshRoomName(items) {
    refreshCeiling(items);
    const rooms = items.filter((e) => e.type === 'room');
    $('sel-room-name-row').hidden = !rooms.length;
    if (!rooms.length) return;
    const on = rooms.filter((e) => M.nameShown(e, state.show)).length;
    $('sel-room-name').checked = on === rooms.length;
    $('sel-room-name').indeterminate = on > 0 && on < rooms.length;
    $('sel-room-name-text').textContent = rooms.length > 1 ? `Show the names of these ${rooms.length} rooms` : 'Show this room\u2019s name';
  }

  $('sel-room-name').addEventListener('change', (e) => {
    const shown = e.target.checked;
    commit(state.elements.map((el) => (el.type === 'room' && selected.has(el.id) ? { ...el, nameShown: shown } : el)));
    refreshInspector();
  });

  $('sel-type').addEventListener('change', (e) => {
    updateSelected((el) => {
      const next = M.convert(el, e.target.value);
      if (!next) say('That shape cannot become that type.');
      return next;
    });
    refreshInspector();
  });

  const lengthText = (m) => U.formatLength(m, state.units, state.precision).replace(/ m$/, '').replace('′', "'").replace('″', '"');
  const metres = (input) => U.parseLength(input.value, state.units);
  function resizeSelected(key, input) {
    const value = metres(input);
    if (!(value >= 0.005 && value <= 500)) {
      say(state.units === 'ft' ? 'Type a size such as 12\' 6 1/2".' : 'Type a size such as 3.25 or 325 cm.');
      refreshInspector();
      return;
    }
    const shapes = key !== 'r' && shapeSelected();
    if (shapes) {
      const sizes = sizesOf(shapes); // the walls keep their thickness, so the difference stays put
      const middle = value + sizes.centre[key] - sizes[state.sizeAs][key];
      commit(E.resizeShape(state.elements, [...selected], { [key]: middle }));
      refreshInspector();
      return;
    }
    updateSelected((el) => {
      if (el.type === 'curve') return { ...el, r: value };
      return M.LINEAR.includes(el.type)
        ? { ...el, b: G.add(el.a, G.mul(G.unit(G.sub(el.b, el.a)), M.sizedDoor(el) ? G.dist(el.a, el.b) + value - M.doorSize(el) : value)) }
        : window.Stairs.is(el) ? window.Stairs.handSize(el, { ...el, [key]: value })
          : key === 'h' && !only() ? { ...el, h: value, c: G.add(el.c, G.rotate({ x: 0, y: (value - el.h) / 2 }, el.angle || 0)) } : { ...el, [key]: value };
    });
  }
  /* A typed length for the picked wall, on its inside face, outside face or middle. */
  for (const side of ['inside', 'outside', 'centre']) {
    // while typing, the other two boxes show what this length would make them
    $(`sel-wall-${side}`).addEventListener('input', (e) => {
      const value = metres(e.target), free = freeWall();
      if (free) {
        if (!(value > 0.01 && value <= 500)) return;
        const centre = value - free.extra[side];
        if (!(centre > 0.01)) return;
        for (const other of ['inside', 'outside', 'centre']) if (other !== side) $(`sel-wall-${other}`).value = lengthText(centre + free.extra[other]);
        return;
      }
      const wall = pickedWall();
      const pts = wall && value >= 0.01 && value <= 500 && W.setWallLength(wall.el, wall.index, side, value, state.wallThickness);
      if (!pts) return;
      for (const other of ['inside', 'outside', 'centre']) {
        if (other !== side) $(`sel-wall-${other}`).value = lengthText(W.wallLength({ pts }, wall.index, other, state.wallThickness));
      }
    });
    $(`sel-wall-${side}`).addEventListener('change', (e) => {
      const value = metres(e.target), free = freeWall();
      if (free) {
        const centre = value - free.extra[side];
        if (!(value > 0.01 && value <= 500 && centre > 0.01)) {
          say(value > 0.01 ? 'That wall cannot be that length.' : sizeHint());
          refreshInspector();
          return;
        }
        // the walls it meets slide along with it, unless Auto-correct is off
        commit(E.lengthenWall(state.elements, free.el, centre, state.autocorrect));
        refreshInspector();
        return;
      }
      const wall = pickedWall();
      const pts = wall && value >= 0.01 && value <= 500 && W.setWallLength(wall.el, wall.index, side, value, state.wallThickness);
      if (!pts) {
        say(wall && value >= 0.01 ? 'That wall cannot be that length.' : sizeHint());
        refreshInspector();
        return;
      }
      replaceElement(wall.el.id, { ...wall.el, pts });
      refreshInspector();
    });
  }
  $('sel-w').addEventListener('change', (e) => resizeSelected('w', e.target));
  $('sel-h').addEventListener('change', (e) => resizeSelected('h', e.target));
  $('sel-radius').addEventListener('change', (e) => resizeSelected('r', e.target));
  $('sel-angle').addEventListener('change', (e) => {
    const el = only(), value = parseFloat(e.target.value);
    if (!el || !Number.isFinite(value)) { refreshInspector(); return; }
    turnSelected(value - exactDegrees(angleOfElement(el))); // from where it truly is, not the rounded figure shown
  });
  $('sel-sweep').addEventListener('change', (e) => {
    const value = parseFloat(e.target.value);
    if (Number.isFinite(value)) setExtent(value);
    else refreshInspector();
  });
  $('sel-left').addEventListener('click', () => turnSelected(-15));
  $('sel-right').addEventListener('click', () => turnSelected(15));
  $('sel-rotate').addEventListener('click', () => turnSelected(90));
  $('sel-mirror-x').addEventListener('click', () => transformSelected((e, pivot) => E.mirror(e, 'x', pivot)));
  $('sel-mirror-y').addEventListener('click', () => transformSelected((e, pivot) => E.mirror(e, 'y', pivot)));
  $('sel-flip').addEventListener('click', () => updateSelected((el) => ({ ...el, side: -(el.side || (el.type === 'window' ? -1 : 1)) })));
  $('sel-hinge').addEventListener('click', () => updateSelected((el) => ({ ...el, a: el.b, b: el.a, side: -(el.side || 1) })));
  $('sel-lines').addEventListener('click', () => {
    const el = only();
    if (!el || !M.BOXED.includes(el.type)) return;
    window.LineEdit.open({ el, name: nameOf(el), measure: measureWords, onDone: (lines) => {
      const next = { ...byId(el.id), lines };
      if (!lines) delete next.lines;
      replaceElement(el.id, next);
    } });
  });
  $('sel-bend').addEventListener('click', () => {
    updateSelected((el) => E.bend(el));
    say('Drag the middle dot to change the curve.');
  });
  $('sel-point').addEventListener('click', () => {
    const index = corner && corner.index;
    corner = null;
    updateSelected((el) => E.removePoint(el, index));
  });
  function setCornerAngle(degrees) {
    const el = corner && byId(corner.id);
    if (!el || !Number.isFinite(degrees)) return;
    const next = E.setCorner(state.elements, el.id, corner.index, degrees);
    if (next !== state.elements) commit(next);
    else say('That corner cannot be set: a curved wall meets it, or the angle is out of range.');
    refreshInspector();
  }
  $('sel-corner').addEventListener('change', (e) => setCornerAngle(parseFloat(e.target.value)));
  $('sel-corner-90').addEventListener('click', () => setCornerAngle(90));
  $('sel-square').addEventListener('click', () => {
    const el = [...selected].map(byId).find((e) => e && e.type === 'room');
    if (!el) return;
    const out = window.Square.floor(state.elements, { only: el.id, lean: (30 * Math.PI) / 180, far: 3 });
    if (!out.walls) { say('Every corner of this room is already square.'); return; }
    commit(out.elements);
    refreshInspector();
    say('Corners squared to 90°. Undo puts them back.');
  });
  /* One part's material from the library. The colour and the kind are kept beside it, so a copy of the app
     without that entry still draws the part much the same. */
  function libraryButton(key, name, now) {
    const entry = now.lib && window.MatLib.get(now.lib);
    const b = control('button', { type: 'button', className: 'mat-open', textContent: entry ? entry.name : 'Choose from library…' });
    b.setAttribute('aria-label', `Library material of ${name}${entry ? `: ${entry.name}` : ''}`);
    b.addEventListener('click', () => window.MatPick.open({ current: now.lib, title: `Material: ${name}`,
      onPick: (chosen) => updateSelected((e) => P.patch(e, key, { lib: chosen.id, fill: chosen.colour, mat: chosen.kind })) }));
    return b;
  }
  /* Every colour a piece of furniture is drawn in, each with its own picker and material. */
  function refreshColourAreas(el) {
    const own = el && M.BOXED.includes(el.type) && !window.Stairs.is(el) && !(el.style === 'model');
    let areas = [];
    try { if (own && window.Mesh3D) areas = window.Mesh3D.colourAreas(el); } catch (err) { console.warn(err); }
    $('sel-colours-row').hidden = !areas.length;
    if (!areas.length) return;
    $('sel-colours').replaceChildren(...areas.map((area) => {
      const now = P.get(el, area.key);
      const row = control('div', { className: 'piece' });
      const colour = control('input', { type: 'color', value: P.colour(el, area.key) || area.hex });
      colour.setAttribute('aria-label', `Colour of ${area.name}`);
      colour.addEventListener('change', () => updateSelected((e) => P.patch(e, area.key, { fill: colour.value })));
      const finish = control('select', {});
      finish.setAttribute('aria-label', `Material of ${area.name}`);
      for (const [value, label] of P.MATERIALS) finish.append(control('option', { value, textContent: label, selected: value === (now.mat || '') }));
      finish.addEventListener('change', () => updateSelected((e) => P.patch(e, area.key, { mat: finish.value, lib: '' })));
      const plain = control('button', { type: 'button', textContent: 'Put this colour back', hidden: !now.fill && !now.mat && !now.lib });
      plain.addEventListener('click', () => updateSelected((e) => P.patch(e, area.key, { fill: '', mat: '', lib: '' })));
      row.append(colour, control('span', { textContent: area.name }), finish, libraryButton(area.key, area.name, now), plain);
      return row;
    }));
  }
  /* A room's sides as separate walls, keeping thickness, curves and its name. */
  function wallsOf(room) {
    const bare = ({ x, y }) => ({ x, y });
    const walls = room.pts.map((p, i) => {
      const wall = { id: M.uid(), layer: room.layer, type: 'wall', label: '',
        a: bare(p), b: bare(room.pts[(i + 1) % room.pts.length]), ...(p.t ? { thick: p.t } : {}), ...(p.build ? { build: p.build } : {}), ...(p.high ? { high: p.high } : {}) };
      return p.arc ? E.setExtent(wall, p.arc) : wall;
    });
    const name = room.label ? [{ id: M.uid(), layer: room.layer, type: 'text', p: G.centroid(room.pts), text: room.label }] : [];
    return { walls, name };
  }

  /* Taking one wall out of a room leaves that side open; the room keeps its floor and its other walls. */
  function deleteWall({ el: room, index }) {
    const a = room.pts[index], b = room.pts[(index + 1) % room.pts.length];
    const next = W.removeWall(state.elements, [a, b], room.layer, a.t, state.wallThickness);
    selected.clear();
    wallPick = null;
    commit(next);
    refreshInspector();
    say('Wall removed. Undo brings it back.');
  }
  /* What is left when these are deleted: a wall goes from everything that shares it, a room takes its own walls. */
  function without(elements, gone) {
    let next = elements.filter((e) => !gone.has(e.id));
    for (const e of elements.filter((x) => gone.has(x.id))) {
      if (e.type === 'wall') next = W.removeWall(next, [e.a, e.b], e.layer, e.thick, state.wallThickness);
      else if (e.type === 'room') next = W.withoutRoomWalls(next, e, state.wallThickness);
    }
    return next;
  }

  $('sel-whole').addEventListener('click', () => { wallPick = null; refreshInspector(); draw(); });
  $('sel-split').addEventListener('click', () => {
    const room = only();
    if (!room) return;
    const { walls, name } = wallsOf(room);
    selected.clear();
    commit(state.elements.filter((e) => e !== room).concat(walls, name));
    say('Split into walls. Each one can now be erased on its own.');
  });
  $('sel-delete').addEventListener('click', deleteSelected);
  $('sel-size-as').addEventListener('change', (e) => { state.sizeAs = e.target.value; save(); refreshInspector(); });
  for (const mode of ['move', 'pull', 'bend']) {
    $(`drag-${mode}`).addEventListener('click', () => { dragMode = mode; refreshInspector(); draw(); });
  }
  $('sel-thick').addEventListener('change', (e) => {
    const typed = e.target.value.trim();
    const value = typed ? U.parseThickness(typed, state.units) : 0; // emptied: back to the project's own
    if (typed && !(value >= 0.01 && value <= 1.5)) {
      say(state.units === 'ft' ? 'Type a thickness in inches, such as 4 1/2.' : 'Type a thickness in centimetres, such as 20.');
      refreshInspector();
      return;
    }
    setThickness(value);
  });
  $('sel-high').addEventListener('change', (e) => setHigh(e.target.value));
  $('sel-build').addEventListener('change', (e) => setBuild(e.target.value));
  $('sel-thick-all').addEventListener('click', () => setThickness(thicknessShown() || state.wallThickness, true));

  /* ---------- handwriting ---------- */

  const WORD_PAUSE = 1200; // ms without the pen before a word is read
  const title = (w) => (w === 'tv' || w === 'wc' ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1));

  function waitForWord() {
    clearTimeout(wordTimer);
    if (word.length) wordTimer = setTimeout(readWord, oneLetter(word) ? FIRST_LETTER_PAUSE : WORD_PAUSE);
  }

  /* One letter on its own, such as the D at the start of "door": the rest of the word is probably coming. */
  const FIRST_LETTER_PAUSE = 2600; // ms
  const oneLetter = (strokes) => strokes.length > 0 && strokes.length <= 2 && !!H.readLetter(strokes);
  const keepStrokes = (strokes, before) => { settled = { strokes, before, after: snapshot(), tool, at: Date.now() }; };

  /* The pen has gone on writing after the letters so far were judged too soon: take the question or the
     result back and carry on with the same word. */
  function rejoin(p) {
    const was = settled;
    settled = null;
    if (!was || was.tool !== tool || Date.now() - was.at > 8000 || held.length || word.length) return;
    const box = G.bbox(was.strokes.flat());
    if (box.h * view.scale > LETTER_SIZE || !H.continues(was.strokes, p, 1 / view.scale)) return;
    if (snapshot() !== was.after) return; // something else was changed since
    pending = null;
    ask.hidden = true;
    closeChip();
    if (was.after !== was.before) { stepHistory(history.past, history.future); history.future.pop(); }
    if (tool === 'draw') held = was.strokes.slice(); else word = was.strokes.slice();
    draw();
  }

  /* Turn a read word into what it stands for, where it was written. */
  function useWord(name, centre, drawn) {
    const rooms = visible().filter((e) => e.type === 'room' && G.pointInPolygon(centre, M.outline(e)));
    rooms.sort((a, b) => G.polygonArea(M.outline(a)) - G.polygonArea(M.outline(b)));
    const wet = rooms[0] && /bath|toilet|wc|ensuite|powder/i.test(rooms[0].label || '');
    const entry = !H.ROOM_WORDS.includes(name) && L.find(name === 'vanity' && wet ? 'bathroom vanity' : name);
    if (entry) {
      let element = shaped(onActive({ id: M.uid(), ...L.make(entry, G.snapPoint(centre, 0.05)) }), drawn);
      element = M.BOXED.includes(element.type) ? settle(element, visible(), 0, true) : E.snapToWall(element, visible(), 0.8);
      commit(state.elements.concat(element));
      say(`${said(entry.title || entry.name)} added. Use Select to move it.`);
      return;
    }
    if (rooms[0] && editable().includes(rooms[0])) {
      const hidden = !M.nameShown(rooms[0], state.show);
      replaceElement(rooms[0].id, { ...rooms[0], label: title(name), ...(hidden ? { nameShown: true } : {}) });
    }
    else commit(state.elements.concat(onActive({ id: M.uid(), type: 'text', p: centre, text: title(name) })));
  }

  function learn(name, features) {
    writing.push({ word: name, ...features });
    const mine = writing.filter((t) => t.word === name);
    if (mine.length > 4) writing.splice(writing.indexOf(mine[0]), 1);
    if (writing.length > 200) writing.shift();
    try { localStorage.setItem(WRITING, JSON.stringify(writing)); } catch { /* storage is full */ }
  }

  /* A handwritten label stays exactly as written. Its strokes share a `note` id and
     remember which shape they were written on, so they travel with it. */
  function addNote(strokes) {
    const box = G.bbox(strokes.flat());
    const under = editable().filter((e) => e.type !== 'ink' && e.type !== 'image');
    const target = M.hitTest(under, { x: box.cx, y: box.cy }, 12 / view.scale, true);
    const note = M.uid();
    const ink = strokes.map((pts) => onActive({
      id: M.uid(), type: 'ink', label: '', brush: 'pen', color: '#1c2326', width: 2.2 / view.scale,
      note, ...(target ? { on: target.id } : {}), pts: pts.length > 1 ? pts : [pts[0], pts[0]],
    }));
    // the new handwriting takes the place of a typed name
    const next = state.elements.map((e) => {
      if (!target || e !== target) return e;
      const named = e.type !== 'text' && e.label ? { ...e, label: '' } : e;
      return e.type === 'room' && !M.nameShown(e, state.show) ? { ...named, nameShown: true } : named;
    });
    commit(next.concat(ink));
  }

  /* A note's strokes, and any notes written on the given shapes, go with them. */
  function withNotes(ids) {
    const all = new Set(ids);
    const notes = new Set(state.elements.filter((e) => e.note && (all.has(e.id) || all.has(e.on))).map((e) => e.note));
    for (const e of state.elements) if (notes.has(e.note)) all.add(e.id);
    return all;
  }

  function readWord() {
    clearTimeout(wordTimer);
    const strokes = word;
    word = [];
    if (!strokes.length) return;
    draw();
    if (tool === 'label') { addNote(strokes); return; }
    const box = G.bbox(strokes.flat());
    const centre = { x: box.cx, y: box.cy };
    const size = Math.max(box.w, box.h) * view.scale;
    const result = size > 24 ? H.read(strokes, writing) : null;
    if (!result) { say('Write the whole word, a little bigger.'); return; }
    const keepInk = () => commit(state.elements.concat(strokes.map((pts) => onActive({
      id: M.uid(), type: 'ink', label: '', brush: 'pen', color: '#1c2326', width: 2.5 / view.scale,
      pts: pts.length > 1 ? pts : [pts[0], pts[0]],
    }))));
    const ask = () => askWord(strokes, result, centre, 'Keep it as ink', keepInk);
    if (result.confident && !oneLetter(strokes)) actOnWord(result.ranked[0].word, centre, ask);
    else { const before = snapshot(); ask(); keepStrokes(strokes, before); }
  }

  /* Acting without asking still leaves a way to say that was wrong. */
  function actOnWord(name, centre, otherwise) {
    useWord(name, centre);
    offerChange(`Read “${name}”`, centre, otherwise);
  }

  function offerChange(message, anchor, redo) {
    lastGuess = { redo, after: snapshot(), anchor };
    $('chip-text').textContent = message;
    $('chip-name').hidden = true;
    chip.hidden = false;
    place(chip, anchor);
    clearTimeout(chipTimer);
    chipTimer = setTimeout(closeChip, 6000);
  }

  function askWord(strokes, result, centre, otherLabel, otherwise) {
    const guesses = result.ranked.slice(0, 3).map((r) => r.word);
    openQuestion({
      question: 'Which word did you write?',
      features: null,
      strokes,
      candidates: [
        ...guesses.map((name) => ({ key: name, label: title(name), elements: [] })),
        { key: 'sketch', label: otherLabel, elements: [] },
      ],
      pick: (i) => {
        if (i >= guesses.length) { otherwise(); return; }
        learn(guesses[i], result.features);
        useWord(guesses[i], centre);
      },
    }, strokes.flat());
  }

  /* Writing with the Draw tool: letters are small strokes that follow each other
     quickly, so a small stroke waits a moment before it is tidied into a shape. */
  const LETTER_PAUSE = 1200, WRITING_PAUSE = 1300, LETTER_SIZE = 320, LONG_LINE = 210; // ms, ms, px, px

  const isStraight = (raw) => G.dist(raw[0], raw[raw.length - 1]) > G.pathLength(raw) * 0.92;
  /* Letter-sized: not too big, and not a long ruled line, which is a wall. */
  const isSmall = (raw) => {
    const b = G.bbox(raw);
    return Math.max(b.w, b.h) * view.scale < (isStraight(raw) ? LONG_LINE : LETTER_SIZE);
  };

  function waitForLetters() {
    clearTimeout(heldTimer);
    if (held.length) heldTimer = setTimeout(releaseHeld, oneLetter(held) ? FIRST_LETTER_PAUSE : held.length > 1 ? WRITING_PAUSE : LETTER_PAUSE);
  }

  function drawStroke(raw) {
    const long = isStraight(raw) && G.pathLength(raw) * view.scale >= LONG_LINE;
    if (state.autocorrect && !long && (isSmall(raw) || H.isScrawl(raw) || (held.length && carriesOn(raw[0])))) {
      held.push(raw);
      waitForLetters();
      return;
    }
    releaseHeld();
    finishStroke(raw);
  }

  /* The next letter along, or the next part of a small drawing. */
  function carriesOn(p) {
    if (H.continues(held, p, 1 / view.scale)) return true;
    const b = G.bbox(held.flat()), reach = 50 / view.scale;
    return p.x > b.minX - reach && p.x < b.maxX + reach && p.y > b.minY - reach && p.y < b.maxY + reach;
  }

  /* "Is this a toilet?" for something drawn the way it looks from above. */
  function askSymbol(strokes, found, otherwise) {
    const choices = [{ key: found.key, label: `Yes, a ${found.name}`, element: found.element },
      ...found.others.map((o) => ({ key: o.key, label: o.name, element: o.element }))];
    openQuestion({
      question: `Is this a ${found.name}?`,
      strokes,
      candidates: [
        ...choices.map((c) => ({ key: c.key, label: c.label, elements: [c.element] })),
        { key: 'sketch', label: 'No, keep my shapes', elements: [] },
      ],
      pick: (i) => {
        if (i >= choices.length) { otherwise(); return; }
        commit(state.elements.concat(onActive({ ...keepStair(choices[i].element), id: M.uid() })));
      },
    }, strokes.flat());
  }

  /* Decide what the waiting strokes were: a word, a fitting, or ordinary shapes. */
  function releaseHeld() {
    clearTimeout(heldTimer);
    const strokes = held;
    held = [];
    if (!strokes.length) return;
    draw();

    const asShapes = () => {
      for (const raw of strokes.slice(0, -1)) {
        const result = readStroke(raw);
        if (!result) continue;
        if (result.confident) commit(addCandidate(result.candidates[0]));
        else commit(state.elements.concat(onActive({ id: M.uid(), type: 'sketch', label: '', pts: G.simplify(raw, 1 / view.scale) })));
      }
      finishStroke(strokes[strokes.length - 1]);
    };

    const box = G.bbox(strokes.flat());
    const centre = { x: box.cx, y: box.cy };
    // something taught before, drawn or written the same way again
    const taught = (strokes.length > 1 || H.looksWritten(strokes)) && H.recall(strokes, writing);
    if (taught) { actOnWord(taught.word, centre, asShapes); return; }

    const symbol = strokes.some(H.isScrawl) ? null : S.recognise(strokes);
    const ruled = !strokes.some(H.isScrawl) && strokes.every(isStraight) && strokes.length < 5;
    const result = !ruled && H.looksWritten(strokes) ? H.read(strokes, writing) : null;
    // a clear word beats a drawing; a drawing beats a doubtful word
    if (symbol && !(result && result.confident && result.ranked[0].score < 0.65)) {
      askSymbol(strokes, symbol, asShapes);
      if (oneLetter(strokes)) keepStrokes(strokes, snapshot());
      return;
    }
    if (result && result.ranked[0].score <= 1.25) {
      const askAgain = () => askWord(strokes, result, centre, 'Keep as shapes', asShapes);
      const before = snapshot();
      if (result.confident) actOnWord(result.ranked[0].word, centre, askAgain);
      else { askAgain(); keepStrokes(strokes, before); }
      return;
    }
    const letter = strokes.length <= 3 && !ruled && Math.max(box.w, box.h) * view.scale > 24 && H.readLetter(strokes);
    if (letter) {
      const before = snapshot();
      commit(state.elements.concat(strokes.map((pts) => onActive({ id: M.uid(), type: 'ink', label: '', brush: 'pen',
        color: '#1c2326', width: 2.2 / view.scale, pts }))));
      offerChange(`Kept as the letter ${letter.letter.toUpperCase()}`, centre, asShapes);
      keepStrokes(strokes, before);
      return;
    }
    asShapes();
  }

  /* ---------- drag handles ---------- */

  const selecting = () => tool === 'select' || tool === 'lasso';

  /* Corner dots for the selected walls and rooms, plus one knob that turns the selection. */
  function currentHandles() {
    const items = chosen();
    if (!items.length) return [];
    const points = items.length <= 8
      ? items.filter((el) => items.length === 1 || ['wall', 'room', 'curve'].includes(el.type)).flatMap(E.handles)
      : [];
    const box = E.bounds(items);
    const only1 = items.length === 1 ? items[0] : null;
    const resizable = only1 && (M.BOXED.includes(only1.type) || only1.type === 'image');
    const tiny = resizable && Math.min(only1.w, only1.h) * view.scale < 44; // small things keep only corner knobs, pushed clear of the body
    const above = items.some((el) => el.type === 'door') ? 44 : resizable ? (tiny ? 60 : 46) : 30;
    if (resizable) { // square knobs on every corner and side, each moving that side or corner only
      const gap = (tiny ? 18 : 13) / view.scale;
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]].filter(([sx, sy]) => !tiny || (sx && sy))) {
        const out = G.rotate({ x: sx * (only1.w / 2 + gap), y: sy * (only1.h / 2 + gap) }, only1.angle);
        points.push({ id: only1.id, kind: 'size', sx, sy, p: G.add(only1.c, out) });
      }
    }
    // an arrow past each end of a chosen wall pulls it longer along its own line, corner or not
    const side = only1 && only1.type === 'room' ? pickedWall() : null;
    const line = only1 && only1.type === 'wall' ? [only1.a, only1.b] : side && side.line.length === 2 ? side.line : null;
    if (line && G.dist(...line) > 0.01) {
      line.forEach((end, index) => {
        const away = G.unit(G.sub(end, line[1 - index]));
        points.push({ id: only1.id, kind: 'extend', index, p: G.add(end, G.mul(away, 30 / view.scale)), end, away,
          thick: side ? only1.pts[side.index].t : only1.thick, build: side ? only1.pts[side.index].build : only1.build,
          high: side ? only1.pts[side.index].high : only1.high });
      });
    }
    return [...points, { kind: 'turn', p: { x: box.cx, y: box.minY - above / view.scale }, pivot: { x: box.cx, y: box.cy } }];
  }

  /* A small arrow on the front edge (the bottom of the drawing, before it is turned), so front, back, left and right can be read. */
  function drawFront(px) {
    const items = chosen();
    const el = items.length === 1 ? items[0] : null;
    if (!el || !M.BOXED.includes(el.type) || M.isGround(el) || ['door', 'window', 'sliding'].includes(el.type)) return;
    const size = Math.min(el.w, el.h, 0.9 * 40 * px);
    const tip = G.add(el.c, G.rotate({ x: 0, y: el.h / 2 + 7 * px }, el.angle));
    const base = (dx) => G.add(el.c, G.rotate({ x: dx, y: el.h / 2 - 3 * px }, el.angle));
    const half = Math.max(4 * px, Math.min(size / 3, 8 * px));
    ctx.save();
    ctx.fillStyle = R.ACCENT;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y); ctx.lineTo(base(-half).x, base(-half).y); ctx.lineTo(base(half).x, base(half).y);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawHandles(px) {
    ctx.save();
    ctx.lineWidth = px * 2;
    ctx.strokeStyle = R.ACCENT;
    for (const h of currentHandles()) {
      const radius = (h.kind === 'add' ? 4.5 : h.kind === 'extend' ? 9 : 6.5) * px;
      if (h.kind === 'turn') {
        ctx.beginPath(); ctx.moveTo(h.p.x, h.p.y); ctx.lineTo(h.p.x, h.p.y + 16 * px); ctx.stroke();
      }
      ctx.fillStyle = h.kind === 'turn' || h.kind === 'bulge' ? R.ACCENT : '#ffffff';
      ctx.beginPath();
      if (h.kind === 'size') ctx.rect(h.p.x - radius, h.p.y - radius, radius * 2, radius * 2);
      else ctx.arc(h.p.x, h.p.y, radius, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      if (h.kind === 'extend') { // a chevron pointing the way the wall will grow
        const a = Math.atan2(h.away.y, h.away.x), tip = G.add(h.p, G.mul(h.away, 3 * px));
        ctx.beginPath();
        for (const turn of [2.4, -2.4]) { ctx.moveTo(tip.x, tip.y); ctx.lineTo(tip.x + Math.cos(a + turn) * 5.5 * px, tip.y + Math.sin(a + turn) * 5.5 * px); }
        ctx.stroke();
      }
      if (h.kind === 'add') {
        ctx.beginPath();
        ctx.moveTo(h.p.x - 2.5 * px, h.p.y); ctx.lineTo(h.p.x + 2.5 * px, h.p.y);
        ctx.moveTo(h.p.x, h.p.y - 2.5 * px); ctx.lineTo(h.p.x, h.p.y + 2.5 * px);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function handleAt(world, pointerType) {
    const reach = (pointerType === 'mouse' ? 9 : 20) / view.scale;
    let best = null;
    for (const h of currentHandles()) {
      const d = G.dist(h.p, world);
      // corners win over "add a corner" dots when they crowd each other
      const score = d + (h.kind === 'add' ? reach / 4 : 0);
      if (d <= reach && (!best || score < best.score)) best = { handle: h, score };
    }
    return best && best.handle;
  }

  const fineStep = () => Math.min(state.snap, state.units === 'ft' ? U.INCH : 0.01);
  /* The grid pulls only when the pen is already close to one of its lines. */
  const gridReach = () => state.snap * snapFeel().grid;
  const loosely = (p) => ({ x: G.soft(p.x, state.snap, fineStep(), gridReach()), y: G.soft(p.y, state.snap, fineStep(), gridReach()) });
  /* Furniture catches a wall only when it is nearly touching, unless snapping is strong. */
  // screen distance, held to a real-world range so that zooming out does not lengthen the pull
  const within = (pixels) => Math.min(snapFeel().most, Math.max(snapFeel().least, pixels / view.scale));
  const catchReach = () => within(snapFeel().wall);
  // against the walls first, then into a corner if it is a corner piece, then flush with the cabinets beside it
  const settle = (el, walls, extra = 0, back = false) => {
    if (!(snapFeel().wall && M.BOXED.includes(el.type))) return el;
    // a porch goes on the outside of the house, its back to the wall
    if (window.Porch.is(el)) return window.Porch.snap(el, walls.filter((e) => e.type === 'room' && !e.zone).map((r) => M.ring(r)), state.wallThickness, catchReach() + extra + 0.3);
    const fixed = M.wallBacked(el); // back to the wall however it was turned, and from a little further off
    const K = window.Kitchen, placed = E.snapToWall(el, walls, catchReach() + extra + (fixed ? 0.3 : 0), state.wallThickness, back || fixed);
    return K.run(K.nook(placed, walls, M.wallSegments, state.wallThickness, catchReach() + 0.2), walls, Math.min(0.2, catchReach() + 0.08) + extra);
  };

  /* ---------- one thing on top of another ---------- */

  /* How tall an item stands, from its own 3D shape. */
  const HANGS = /^(pendant|chandelier|flush mount|semi-flush|ceiling (fan|light))/i;
  /* Answers that take building an item in 3D to find, kept for items of the same make and size. */
  const sizesBuilt = new Map();
  function measureOnce(kind, el, work) {
    const { id, c, angle, label, layer, lift, ...shape } = el;
    const key = `${kind}|${wallHeight()}|${lift > 0}|${JSON.stringify(shape)}`;
    if (sizesBuilt.has(key)) return sizesBuilt.get(key);
    const value = work();
    if (sizesBuilt.size > 600) sizesBuilt.clear();
    if (value) sizesBuilt.set(key, value); // nothing yet may only mean its model is still loading
    return value;
  }
  const heightOf = (el) => measureOnce('height', el, () => {
    const m = window.Mesh3D.build([{ ...el, lift: 0 }], { height: wallHeight(), usual: state.wallThickness });
    return m.max[1] > 0 ? m.max[1] : 0;
  });
  const hasTop = (el) => measureOnce('top', el, () => window.Mesh3D.hasTop(el));
  /* Things that tuck under a table or counter rather than stand on it. */
  const SEATS = /chair|stool|seat|bench|ottoman|pouf|sofa|couch|person|people|man |woman|child|dog|cat|horse|bin\b|trolley|cart/i;
  const NEVER_ON_TOP = ['sink', 'chair', 'sofa', 'bed', 'table', 'column', 'stairs', 'lift', 'toilet', 'bath', 'shower', 'wardrobe', 'counter', 'stove', 'fridge'];
  /* An item that, put down over another, goes on top of it: small, not a seat, and not hung or lifted by hand. */
  // a height typed by hand, or one that puts it on a wall, is kept; the library's usual height for a lamp or vase is not
  const stackable = (el) => M.BOXED.includes(el.type) && !NEVER_ON_TOP.includes(el.type) && !M.isGround(el) && !el.hung && !el.liftSet
    && !(el.lift >= 1.2 && !el.sits) && el.w * el.h < 0.6 && Math.max(el.w, el.h) < 1.2 && !SEATS.test(`${el.item || ''} ${el.label || ''}`);
  /* The highest upward-facing surface of `support` over any of the points, or 0. */
  function topOf(support, pts) {
    const solid = window.Mesh3D.build([support], { height: wallHeight(), usual: state.wallThickness }).solid;
    let best = 0;
    for (let i = 0; i < solid.length; i += 30) {
      if (solid[i + 4] < 0.5) continue; // the normal of the first corner: only faces that look up
      const ax = solid[i], az = solid[i + 2], bx = solid[i + 10], bz = solid[i + 12], cx = solid[i + 20], cz = solid[i + 22];
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(det) < 1e-10) continue;
      for (const p of pts) {
        const l1 = ((bz - cz) * (p.x - cx) + (cx - bx) * (p.y - cz)) / det, l2 = ((cz - az) * (p.x - cx) + (ax - cx) * (p.y - cz)) / det, l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        best = Math.max(best, l1 * solid[i + 1] + l2 * solid[i + 11] + l3 * solid[i + 21]);
      }
    }
    return best;
  }
  /* Put an item on whatever it was set down over, or back on the floor when it has left what it sat on. */
  function restOn(el, others) {
    if (!stackable(el)) return el;
    const pts = [el.c, ...G.rectCorners(el.c, el.w * 0.4, el.h * 0.4, el.angle || 0)];
    const myArea = el.w * el.h;
    let best = null, top = 0;
    for (const o of others) {
      if (o.id === el.id || !M.BOXED.includes(o.type) || M.isGround(o) || o.sits === el.id || o.hung) continue;
      if (o.w * o.h < myArea * 1.3 || (o.lift > 0 && !o.sits)) continue;
      if (!G.pointInPolygon(el.c, M.outline(o))) continue;
      const t = topOf(o, pts);
      if (t > 0.05 && t < 2.2 && t > top) { top = t; best = o; }
    }
    const { sits, lift, ...rest } = el;
    if (best) return { ...rest, lift: Math.round(top * 1000) / 1000, sits: best.id };
    return sits ? rest : el;
  }
  /* After a move: everything that was carried and can stand on something finds its surface. */
  function restAll(ids) {
    let changedAny = false;
    const next = state.elements.map((el) => {
      if (!ids.has(el.id) || !stackable(el)) return el;
      if (el.sits && ids.has(el.sits)) return el; // it travelled with what it stands on
      const now = restOn(el, visible());
      if (now !== el) changedAny = true;
      return now;
    });
    if (changedAny) state.elements = next;
    return changedAny;
  }

  /* Corners click onto other corners, otherwise near the grid. */
  function snapCorner(p, moving) {
    const measured = action.elements.find((e) => e.id === moving && e.type === 'measure');
    if (measured) return measurePoint(p, action.handle.index ? measured.a : measured.b, moving);
    const others = action.elements.filter((e) => e.id !== moving).flatMap((e) =>
      (e.type === 'wall' ? [e.a, e.b] : e.type === 'room' ? e.pts : []));
    const hit = others.find((q) => G.dist(p, q) < snapFeel().corner / view.scale);
    if (hit) return { x: hit.x, y: hit.y };
    const out = loosely(p);
    const h = action.handle;
    const el = action.elements.find((e) => e.id === moving);
    let beside = [];
    if (el && el.type === 'room') {
      const n = el.pts.length;
      beside = h.kind === 'add' ? [el.pts[h.index], el.pts[(h.index + 1) % n]] : [el.pts[(h.index + n - 1) % n], el.pts[(h.index + 1) % n]];
    } else if (el && el.type === 'wall') {
      beside = [h.index ? el.a : el.b];
    }
    for (const axis of ['x', 'y']) {
      const across = axis === 'x' ? 'y' : 'x';
      // within reach of the pen, or within about 6 degrees of the wall being level or upright
      const level = beside.find((q) => Math.abs(p[axis] - q[axis]) < Math.max(16 / view.scale, Math.abs(p[across] - q[across]) * 0.1));
      if (level) out[axis] = level[axis];
    }
    return out;
  }

  function dragHandleTo(world) {
    const h = action.handle;
    if (h.kind === 'turn') {
      const angleTo = (p) => Math.atan2(p.y - h.pivot.y, p.x - h.pivot.x);
      let turn = angleTo(world) - angleTo(action.from);
      // what settles on the 15° steps is the angle it ends at, so something a little askew can be put straight
      const lead = action.elements.find((e) => action.turning.includes(e.id) && (e.a || Number.isFinite(e.angle)));
      const base = lead ? angleOfElement(lead) : 0, total = base + turn;
      const step = Math.PI / 12, nearest = Math.round(total / step) * step;
      const one = Math.PI / 180; // otherwise whole degrees
      turn = (Math.abs(total - nearest) < 0.07 ? nearest : Math.round(total / one) * one) - base;
      const ids = new Set(action.turning);
      state.elements = action.elements.map((e) => (ids.has(e.id) ? E.rotate(e, turn, h.pivot) : e));
      return;
    }
    if (h.kind === 'size') {
      const step = Math.min(state.snap, state.units === 'ft' ? U.INCH : 0.05);
      state.elements = action.elements.map((e) => {
        if (e.id !== h.id) return e;
        // the pen holds the knob, which sits a little outside the side or corner it moves
        const gap = G.rotate({ x: h.sx * 13 / view.scale, y: h.sy * 13 / view.scale }, e.angle);
        const sold = state.units === 'ft' && e.type === 'furniture' && L.standardSize(e.style, e.unit, e.w, e.h, e.tall);
        const next = E.resizeSides(e, G.sub(world, gap), h.sx, h.sy, sold ? U.INCH * 3 : step);
        return window.Stairs.is(e) ? window.Stairs.handSize(e, next) : next; // a stair follows the pen too
      });
      refreshInspector();
      return;
    }
    if (h.kind === 'extend') {
      const step = Math.min(state.snap, state.units === 'ft' ? U.INCH : 0.05);
      const by = Math.round(G.dot(G.sub(world, action.from), h.away) / step) * step;
      const to = G.add(h.end, G.mul(h.away, by));
      const el = action.elements.find((e) => e.id === h.id);
      if (el.type === 'wall') { // this end of this wall moves; whatever it joined stays where it was
        const other = h.index ? el.a : el.b;
        if (G.dot(G.sub(to, other), h.away) > 0.1) state.elements = action.elements.map((e) => (e === el ? { ...e, [h.index ? 'b' : 'a']: to } : e));
      } else { // a side of a room carries on past its corner as a wall of its own
        state.elements = by > 0.05 ? [...action.elements, { id: action.newId, layer: el.layer, type: 'wall', label: '', a: h.end, b: to, ...(h.thick ? { thick: h.thick } : {}), ...(h.build ? { build: h.build } : {}), ...(h.high ? { high: h.high } : {}) }] : action.elements;
      }
      refreshInspector();
      return;
    }
    state.elements = E.dragHandle(action.elements, h, snapCorner(world, h.id), action.newId);
    if (h.kind === 'add' && byId(action.newId)) selected.add(action.newId);
  }

  /* ---------- measuring ---------- */

  function measurePoint(p, from, ignore) {
    const found = W.targets(visible().filter((e) => e.id !== ignore), state.wallThickness);
    return W.snapMeasure(found, p, 16 / view.scale, U.smallest(state.units, state.precision), from);
  }

  /* Pull a new corner out of the wall under the pen, leaving the others where they are. */
  function startPull(edge, at, extra) {
    const el = byId(edge.id);
    const [a, b] = el.type === 'room' ? [el.pts[edge.index], el.pts[(edge.index + 1) % el.pts.length]] : [el.a, el.b];
    const p = G.projectOnSegment(at, a, b).point;
    select([el]);
    action = { kind: 'handle', handle: { id: el.id, kind: 'add', index: edge.index, p }, from: at, moved: false,
      elements: state.elements, ids: [el.id], newId: M.uid(), pulled: true, ...extra };
    refreshInspector();
  }

  /* ---------- library ---------- */

  const RECENT = 'floorplan.recent.v1';
  function recentNames() {
    try {
      const names = JSON.parse(localStorage.getItem(RECENT));
      return Array.isArray(names) ? names : [];
    } catch { return []; }
  }
  function noteRecent(name) {
    try { localStorage.setItem(RECENT, JSON.stringify([name, ...recentNames().filter((n) => n !== name)].slice(0, 9))); } catch { /* full */ }
  }

  /* The parts of a ready-made set, settled: lights hang from the ceiling, and lamps, books and vases
     stand on the table or chest under them. Things on a wall (pictures, mirrors) keep their height. */
  function arrange(parts) {
    const hung = parts.map((p) => (HANGS.test(p.item || '') && M.BOXED.includes(p.type)
      ? { ...p, lift: Math.max(0, +(wallHeight() - heightOf(p)).toFixed(3)), hung: true } : p));
    return hung.map((p) => (stackable(p) && (p.lift || 0) < 0.95 && Math.min(p.w, p.h) >= 0.06 ? restOn(p, hung) : p));
  }

  /* Furniture moved as one piece, a kitchen set or several things at once, clicks flush against a wall it comes close to:
     the shift that does it, across and down separately so that it also sits into a corner. */
  function flushShift(parts, walls, reach = 0.25) {
    if (!parts.length || !parts.every((e) => M.BOXED.includes(e.type) && e.c)) return { x: 0, y: 0 };
    const spans = parts.map((e) => {
      const cs = Math.abs(Math.cos(e.angle || 0)), sn = Math.abs(Math.sin(e.angle || 0));
      return { x: (e.w * cs + e.h * sn) / 2, y: (e.w * sn + e.h * cs) / 2, c: e.c };
    });
    const box = {};
    for (const k of ['x', 'y']) box[k] = [Math.min(...spans.map((s) => s.c[k] - s[k])), Math.max(...spans.map((s) => s.c[k] + s[k]))];
    const best = { x: null, y: null };
    for (const wall of walls) {
      if (wall.type !== 'wall') continue;
      for (const [k, along] of [['x', 'y'], ['y', 'x']]) { // k is the direction the wall is pushed against
        if (Math.abs(wall.a[k] - wall.b[k]) > 0.01) continue;
        const from = Math.min(wall.a[along], wall.b[along]), to = Math.max(wall.a[along], wall.b[along]);
        if (box[along][1] < from || box[along][0] > to) continue;
        const half = (wall.thickness || state.wallThickness || 0.1) / 2;
        for (const gap of [wall.a[k] + half - box[k][0], wall.a[k] - half - box[k][1]]) {
          if (Math.abs(gap) <= reach && (best[k] === null || Math.abs(gap) < Math.abs(best[k]))) best[k] = gap;
        }
      }
    }
    return { x: best.x || 0, y: best.y || 0 };
  }

  /* A ready-made room or yard arrives selected, so one drag puts it in place. */
  function placeSet(set, at) {
    const corner = G.snapPoint({ x: at.x - set.w / 2, y: at.y - set.h / 2 }, 0.05);
    const group = set.grouped ? M.uid() : null;
    let parts = L.build(set, { x: corner.x + set.w / 2, y: corner.y + set.h / 2 }, state.wallThickness)
      .map((part) => onActive({ id: M.uid(), ...part, ...(group ? { group } : {}), ...(set.split ? { part: true } : {}) }));
    if (!set.own) parts = arrange(parts); // a saved set already has every height as it was left
    if (!set.walls && snapFeel().wall) { // a set without walls of its own goes against the wall it lands near
      const shift = flushShift(parts, visible(), 0.4);
      if (shift.x || shift.y) parts = parts.map((part) => M.translate(part, shift));
    }
    setTool('select');
    select(parts);
    commit(state.elements.concat(parts));
    say(set.split ? `${said(set.name)} added. Tap one piece again to change it, swap it or delete it.`
      : set.grouped ? `${said(set.name)} added as a group. Use Ungroup to move, edit or delete one part.` : `${said(set.name)} added. Drag it to move it. Tap one thing to change just that.`);
  }

  /* The model an item is drawn from, if any: a model of its own, or the real model that stands in for a built-in shape. */
  const shownModel = (entry) => (entry.picture ? { model: entry.model, picture: entry.picture } : entry.real ? { model: entry.real.model, picture: entry.real.picture } : null);

  function placeItem(entry, at, waited = false, change = null) {
    if (entry.type === 'set' && !waited) { // fetch every model in it first, so heights and surfaces are known
      const wanted = [...new Set(L.build(entry, at, state.wallThickness).map((p) => p.model).filter((m) => m && !Mo.isLoaded(m)))];
      if (wanted.length) {
        say(`Fetching ${entry.name}…`);
        Promise.all(wanted.map((m) => Mo.ensure(m).catch(() => null))).then(() => placeItem(entry, at, true, change));
        return;
      }
    }
    const shown = shownModel(entry);
    if (shown && !Mo.isLoaded(shown.model)) { // wait for the model to arrive, so it never shows as an empty box
      say(`Fetching ${entry.name}…`);
      Mo.ensure(shown.model).then((m) => { if (m) placeItem(entry, at, false, change); else say(`${entry.name} could not be loaded. Check the connection and try again.`); });
      return;
    }
    noteRecent(entry.name);
    // on a tablet or phone the library and the panel for the new piece would cover the plan between them
    if (!$('library').hidden && stage.clientWidth < 1100) { keptSearch = $('library-search').value; showLibrary(false); }
    if (entry.type === 'set') { placeSet(entry, at); return; }
    let element = onActive({ id: M.uid(), ...L.make(entry, G.snapPoint(at, 0.05)) });
    element = keepStair(element);
    if (change) element = change(element);
    element = M.BOXED.includes(element.type) ? settle(element, visible(), 0, true) : E.snapToWall(element, visible(), 0.6);
    element = restOn(element, visible());
    // ceiling lights and fans hang from the ceiling, whatever the wall height
    if (HANGS.test(entry.name) && M.BOXED.includes(element.type)) element = { ...element, lift: Math.max(0, +(wallHeight() - heightOf(element)).toFixed(3)), hung: true };
    setTool('select');
    select([element]);
    standBy(element.c || at);
    commit(state.elements.concat(element));
    say(element.sits ? `${said(entry.title || entry.name)} added on top of ${nameOf(byId(element.sits)).toLowerCase()}.` : `${said(entry.title || entry.name)} added. Drag it to move it.`);
    // found and shown, never applied by themselves: a stair just chosen should stay the stair chosen
    if (window.Stairs.is(element) && autoLayouts) {
      $('sec-stairs').open = true;
      findLayouts();
    }
  }

  /* A small drawing of each item, made with the same code that draws the plan. */
  const LIBVIEW_KEY = 'floorplan.libview.v1';
  let libraryView = localStorage.getItem(LIBVIEW_KEY) === '2d' ? '2d' : '3d'; // solid pictures tell cabinets apart; flat ones do not
  let thumbGl = null, thumbGlCanvas = null;
  /* The same item as a small solid shape, from the corner, drawn on one shared hidden canvas. */
  /* Draw some elements as a small solid picture; null when there is nothing solid to show. */
  function solidThumb(parts, into, tilt) {
    const mesh = window.Mesh3D.build(parts, { height: 2.4, usual: state.wallThickness || 0.1 });
    if (!mesh.solid.length && !mesh.clear.length) return null;
    thumbGl.show(mesh, false, true);
    thumbGl.orbit.far *= 1.07; // a little room round it, so long pieces are not cut off at the sides
    if (tilt) thumbGl.orbit.tilt = tilt;
    thumbGl.paintNow();
    const out = into || document.createElement('canvas');
    if (!into) out.width = out.height = 192;
    const c = out.getContext('2d');
    c.clearRect(0, 0, out.width, out.height);
    c.drawImage(thumbGlCanvas, 0, 0, out.width, out.height);
    out.setAttribute('aria-hidden', 'true');
    return out;
  }
  function thumbnail3d(entry) {
    try {
      if (!window.View3D || !window.Mesh3D) return null;
      if (!thumbGl) {
        thumbGlCanvas = document.createElement('canvas');
        thumbGlCanvas.className = 'thumb3d';
        thumbGlCanvas.setAttribute('aria-hidden', 'true');
        document.body.append(thumbGlCanvas);
        thumbGl = window.View3D.create(thumbGlCanvas, { small: true });
        thumbGl.look('colour');
      }
      const parts = entry.type === 'set'
        ? L.build(entry, { x: 0, y: 0 }).map((part, i) => ({ id: `t${i}`, layer: 't', ...part, label: '' }))
        : [{ id: 't', layer: 't', ...L.make(entry, { x: 0, y: 0 }), lift: 0, ...(entry.leaf ? { open: 0 } : {}), // shut, so its style shows
          ...(entry.isle && entry.isle.appliance ? { angle: Math.PI } : {}) }]; // turned, so the built-in appliance shows
      return solidThumb(parts, undefined, entry.style === 'kshelf' ? 0.22 : /^(dog|cat|pendant|chandelier|domependant|brasspendant|linearpendant|chhalo|chmobile|chbubbles|chribbon|vanitybar)$|^(pd|fm)|^sc(bell|globe|updown|plaster)$/.test(entry.style) ? 0.3 : 0); // from nearly level, to show brackets, legs and shades
    } catch (error) {
      return null;
    }
  }

  /* In colour, each piece of furniture is drawn on the plan as a lit picture of the real thing seen from straight above,
     made from the same 3D shape as the 3D view. Pictures are kept until the piece changes. */
  let overheadGl = null, overheadCanvas = null;
  const overheadCache = new Map();
  let overheadSpent = 0, overheadBytes = 0, laterTimer;
  /* Another redraw shortly, leaving time between for the pointer and the buttons to be answered. */
  const drawLater = () => { if (laterTimer === undefined) laterTimer = setTimeout(() => { laterTimer = undefined; draw(); }, 60); };
  function overheadPicture(el, finest = 180) {
    try {
      if (!window.View3D || !window.Mesh3D || !(el.w > 0.05) || !(el.h > 0.05)) return null;
      // only what changes how it looks: the same chair in two groups, or on two tables, is one picture
      const { c, angle, id, layer, label, flip, group, sits, hung, liftSet, note, lift, ...rest } = el;
      const key = JSON.stringify([rest, Math.round((lift || 0) * 10)]);
      const kept = overheadCache.get(key);
      if (kept !== undefined) {
        overheadCache.delete(key); overheadCache.set(key, kept); // the latest used is the last to be dropped
        return kept;
      }
      // making one takes a while, so it never holds up a drag, and only one or two are made in a frame; the rest
      // are shown as symbols meanwhile
      if (action || overheadSpent > 12) { drawLater(); return null; }
      const began = performance.now();
      if (!overheadSpent) requestAnimationFrame(() => { overheadSpent = 0; });
      if (!overheadGl) {
        overheadCanvas = document.createElement('canvas');
        overheadCanvas.className = 'thumb3d';
        overheadCanvas.setAttribute('aria-hidden', 'true');
        document.body.append(overheadCanvas);
        overheadGl = window.View3D.create(overheadCanvas, { small: true, alpha: true });
        overheadGl.look('colour');
      }
      const mesh = window.Mesh3D.build([{ ...el, id: 'o', layer: 'o', c: { x: 0, y: 0 }, angle: 0, flip: false }], { height: 2.4, usual: state.wallThickness || 0.1 });
      let picture = null;
      if (mesh.solid.length || mesh.clear.length) {
        const per = Math.min(finest, 480 / Math.max(el.w, el.h)), dpr = Math.min(2, window.devicePixelRatio || 1);
        overheadCanvas.style.width = `${(el.w * per) / dpr}px`;
        overheadCanvas.style.height = `${(el.h * per) / dpr}px`;
        overheadGl.show(mesh, true);
        overheadGl.lookDown({ x: 0, z: 0, w: el.w, h: el.h });
        overheadGl.paintNow();
        picture = document.createElement('canvas');
        picture.width = overheadCanvas.width; picture.height = overheadCanvas.height;
        picture.getContext('2d').drawImage(overheadCanvas, 0, 0);
      }
      overheadCache.set(key, picture);
      // held to about 160 MB, which an iPad can spare; the longest unused go first, never the whole lot at once
      overheadBytes += picture ? picture.width * picture.height * 4 : 0;
      for (const [old, gone] of overheadCache) {
        if (overheadBytes <= 160e6) break;
        overheadCache.delete(old);
        overheadBytes -= gone ? gone.width * gone.height * 4 : 0;
      }
      overheadSpent += Math.max(1, performance.now() - began);
      return picture;
    } catch (error) {
      return null;
    }
  }
  Render.setOverhead(overheadPicture);
  /* Items drawn from a downloaded model have their pictures made ahead (tools/make_thumbs.js), so the library shows
     the real shape without fetching the model. If a picture is missing the older stand-in takes its place. */
  const pictureName = (entry) => `${entry.name} ${shownModel(entry).model}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  /* Trim a preview's blank margins, so the item fills its card. Never more than four times larger, or it goes soft. */
  function framed(canvas) {
    const w = canvas.width, h = canvas.height, c = canvas.getContext('2d');
    const d = c.getImageData(0, 0, w, h).data;
    let left = w, top = h, right = -1, bottom = -1;
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        // anything that is neither clear nor the paper colour in the corner
        if (Math.abs(d[i + 3] - d[3]) < 12 && (d[i + 3] < 12 || Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) < 12)) continue;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        bottom = y;
      }
    }
    if (right < 0) return canvas;
    const bw = right - left + 1, bh = bottom - top + 1, k = Math.min(4, (w * 0.92) / bw, (h * 0.92) / bh);
    if (k < 1.05) return canvas;
    const copy = control('canvas', { width: w, height: h });
    copy.getContext('2d').drawImage(canvas, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0); // a plan drawing leaves its own zoom behind, which would move the crop
    if (d[3] < 12) c.clearRect(0, 0, w, h);
    else { c.fillStyle = `rgb(${d[0]},${d[1]},${d[2]})`; c.fillRect(0, 0, w, h); }
    c.imageSmoothingQuality = 'high';
    c.drawImage(copy, left, top, bw, bh, (w - bw * k) / 2, (h - bh * k) / 2, bw * k, bh * k);
    return canvas;
  }

  function madeThumbnail(entry, view) {
    const out = document.createElement('canvas');
    out.width = out.height = 192;
    out.setAttribute('aria-hidden', 'true');
    const image = new Image();
    image.onload = () => { out.getContext('2d').drawImage(image, 0, 0, out.width, out.height); framed(out); };
    image.onerror = () => out.replaceWith(framed(thumbnail2d(entry, 96)));
    image.src = `models/thumbs/${pictureName(entry)}-${view}.webp`;
    return out;
  }
  const thumbnail = (entry) => {
    if (shownModel(entry)) return madeThumbnail(entry, libraryView === '3d' ? '3d' : 'top');
    const view = libraryView;
    const make = () => framed((view === '3d' && thumbnail3d(entry)) || thumbnail2d(entry, 96));
    if (entry.type !== 'set') return make();
    // a set drawn before its models have arrived shows crossed-out boxes where they go: wait for them
    const wanted = [...new Set(L.build(entry, { x: 0, y: 0 }).map((p) => p.model).filter((m) => m && !Mo.isLoaded(m)))];
    if (!wanted.length) return make();
    const out = control('canvas', { width: 192, height: 192, 'aria-hidden': 'true' });
    Promise.all(wanted.map((m) => Mo.ensure(m).catch(() => null))).then(() => out.getContext('2d').drawImage(make(), 0, 0, out.width, out.height));
    return out;
  };

  function thumbnail2d(entry, size = 56) {
    const out = document.createElement('canvas');
    out.width = out.height = size * 2;
    if (shownModel(entry)) { // a model that ships with the app has its small plan view ready made
      const image = new Image();
      image.onload = () => {
        const c = out.getContext('2d'), k = Math.min(out.width / image.width, out.height / image.height);
        c.drawImage(image, (out.width - image.width * k) / 2, (out.height - image.height * k) / 2, image.width * k, image.height * k);
        const data = c.getImageData(0, 0, out.width, out.height);
        if (!shownModel(entry).toon && Mo.tone(entry.name, data.data)) c.putImageData(data, 0, 0);
        if (size > 56) framed(out);
      };
      image.src = shownModel(entry).picture;
      out.setAttribute('aria-hidden', 'true');
      return out;
    }
    if (entry.type === 'set') {
      // what hangs from the ceiling would be drawn over the furniture under it
      const elements = L.build(entry, { x: 0, y: 0 }).filter((part) => !HANGS.test(part.item || ''))
        .map((part, i) => ({ id: `t${i}`, layer: 't', ...part, label: '' }));
      const fit = (size - 4) / (Math.max(entry.w, entry.h) + 0.3);
      R.drawScene(out.getContext('2d'), { elements, layers: [{ id: 't', visible: true, opacity: 1 }], images: {}, units: 'm' },
        { x: size / 2, y: size / 2, scale: fit, dpr: 2 }, size, size, { grid: false });
      out.setAttribute('aria-hidden', 'true');
      return out;
    }
    const element = { id: 't', layer: 't', ...L.make(entry, { x: 0, y: 0 }) };
    const swings = entry.type === 'door' && !['pocket', 'revolving', 'swing', 'barn', 'accordion'].includes(entry.style);
    const reach = Math.max(entry.w, entry.h) * (entry.style === 'pocket' ? 1.6 : 1.1);
    const scale = (size - 4) / reach;
    const dy = entry.type === 'curve' ? 0 : swings ? (entry.style === 'double' ? entry.w / 4 : entry.w / 2) : 0;
    const dx = entry.style === 'pocket' ? -entry.w * 0.27 : 0;
    R.drawScene(out.getContext('2d'), { elements: [element], layers: [{ id: 't', visible: true, opacity: 1 }],
      images: {}, units: 'm' },
    { x: size / 2 + dx * scale, y: size / 2 + dy * scale, scale, dpr: 2 }, size, size, { grid: false });
    out.setAttribute('aria-hidden', 'true');
    return out;
  }

  /* The inspector shows the same small drawings; each is made once. */
  const thumbs = new Map();
  function thumbnailCopy(entry) {
    if (shownModel(entry)) return madeThumbnail(entry, 'top'); // loads by itself; a copy would be taken before it arrives
    if (!thumbs.has(entry)) thumbs.set(entry, thumbnail2d(entry));
    const source = thumbs.get(entry), copy = document.createElement('canvas');
    copy.width = source.width;
    copy.height = source.height;
    copy.getContext('2d').drawImage(source, 0, 0);
    copy.setAttribute('aria-hidden', 'true');
    return copy;
  }

  /* ---------- a door or window, measured on its wall ---------- */

  const isOpening = (el) => !!el && ['door', 'window', 'sliding'].includes(el.type) && el.style !== 'gablewall';
  const hostOf = (el) => window.Openings.host(state.elements, el, { thickness: state.wallThickness, height: wallHeight() });
  const ELEV = ['width', 'tall', 'sill', 'head', 'left', 'right'];

  function refreshElevation(items) {
    const list = items.length && items.every(isOpening) ? items : [], hosts = list.map(hostOf);
    const shown = list.length && hosts.every(Boolean);
    $('sel-elev-row').hidden = !shown;
    if (!shown) return;
    const one = list.length === 1, sizes = list.map((el, i) => window.Openings.measure(el, hosts[i]));
    $('sel-w-row').hidden = true;
    $('sel-elev').toggleAttribute('hidden', !one);
    $('elev-left-row').hidden = $('elev-right-row').hidden = !one;
    $('elev-sill-row').hidden = !list.every((el) => el.type === 'window');
    $('elev-top-row').hidden = $('elev-sill-row').hidden;
    $('elev-top').value = list.every((el) => el.winTop === list[0].winTop) ? list[0].winTop || '' : '';
    for (const key of ELEV) {
      const same = sizes.every((s) => Math.abs(s[key] - sizes[0][key]) < 0.001);
      $(`elev-${key}`).value = same ? lengthText(Math.max(0, sizes[0][key])) : '';
      $(`elev-${key}`).placeholder = same ? '' : 'Mixed';
    }
    if (one) drawElevation(list[0], hosts[0], sizes[0]);
  }

  /* The wall face from inside: the opening in it, and the run of dimensions along the foot and up the side. */
  function drawElevation(el, h, m) {
    const wide = h.right - h.left, high = h.height, W = 280, pad = { left: 6, right: 52, top: 8, foot: 26 };
    const k = Math.min((W - pad.left - pad.right) / wide, 170 / high), H = high * k + pad.top + pad.foot;
    const x = (v) => pad.left + v * k, y = (v) => pad.top + (high - v) * k;
    const svg = $('sel-elev');
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const put = (tag, at, text) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, value] of Object.entries(at)) node.setAttribute(key, value);
      if (text !== undefined) node.textContent = text;
      svg.append(node);
      return node;
    };
    put('rect', { class: 'elev-wall', x: x(0), y: y(high), width: wide * k, height: high * k });
    // the opening's own outline, arched or round if that is its shape
    const reversed = G.dot(G.sub(el.b, el.a), h.u) < 0, shaped = window.Windows.shaped(el);
    const cuts = shaped ? window.Windows.cuts(el) : [0, 1];
    const rim = cuts.map((t) => {
      const [foot, top] = shaped ? window.Windows.edge(el, reversed ? 1 - t : t, m.width, m.sill, m.head) : [m.sill, m.head];
      return { u: x(m.left + m.width * t), foot: y(foot), top: y(top) };
    });
    put('polygon', { class: 'elev-hole', points: [...rim.map((p) => `${p.u},${p.top}`), ...rim.slice().reverse().map((p) => `${p.u},${p.foot}`)].join(' ') });
    const label = (value) => lengthText(value);
    const tick = (x1, y1, x2, y2) => put('line', { class: 'elev-dim', x1, y1, x2, y2 });
    // along the foot: wall, opening, wall
    const base = y(0) + 9;
    for (const [from, size] of [[0, m.left], [m.left, m.width], [m.left + m.width, m.right]]) {
      if (size < 0.01) continue;
      tick(x(from), base, x(from + size), base);
      tick(x(from), base - 3, x(from), base + 3);
      tick(x(from + size), base - 3, x(from + size), base + 3);
      if (size * k > 22) put('text', { x: x(from + size / 2), y: base + 11, 'text-anchor': 'middle' }, label(size));
    }
    // up the side: under the sill, the opening, over its head
    const side = x(wide) + 8;
    for (const [from, size] of [[0, m.sill], [m.sill, m.tall], [m.head, high - m.head]]) {
      if (size < 0.01) continue;
      tick(side, y(from), side, y(from + size));
      tick(side - 3, y(from), side + 3, y(from));
      tick(side - 3, y(from + size), side + 3, y(from + size));
      if (size * k > 11) put('text', { x: side + 6, y: y(from + size / 2) + 3 }, label(size));
    }
  }

  $('elev-top').addEventListener('change', (e) => {
    commit(state.elements.map((el) => {
      if (!selected.has(el.id) || el.type !== 'window') return el;
      const { winTop, ...rest } = el;
      return e.target.value ? { ...rest, winTop: e.target.value } : rest;
    }));
    refreshInspector();
  });
  for (const key of ELEV) {
    $(`elev-${key}`).addEventListener('change', (e) => {
      const value = e.target.value.trim() === '0' ? 0 : metres(e.target);
      if (!(value >= 0 && value <= 100)) {
        say(state.units === 'ft' ? 'Type a size such as 3\' or 34".' : 'Type a size such as 0.9 or 90 cm.');
        refreshInspector();
        return;
      }
      commit(state.elements.map((el) => {
        const h = selected.has(el.id) && isOpening(el) && hostOf(el);
        return h ? window.Openings.set(el, h, key, value) : el;
      }));
      refreshInspector();
    });
  }

  /* ---------- door and window editor ---------- */

  const OE_KEYS = ['frame', 'panes', 'glaze', 'bars', 'leaf', 'winShape', 'winBars', 'winTrim', 'casing'];
  const trimDoors = (d) => d.style !== 'garage' && d.style !== 'revolving' && d.style !== 'barn';
  /* How big the whole thing is, trim and all, beside the size that was typed. */
  function casingWords() {
    const d = editing.draft, c = window.Mesh3D.casingOf(d), opening = G.dist(d.a, d.b);
    $('oe-overall').textContent = !trimDoors(d) ? '' : `${M.sizedDoor(d) ? `${lengthText(M.doorSize(d))} door, ` : ''}${lengthText(opening)} opening in the wall, ${lengthText(opening + 2 * c.w)} across the trim.`;
  }
  let editing = null;
  function ensureThumbGl() {
    if (thumbGl) return;
    thumbnail3d({ type: 'set', w: 0, h: 0, name: '' }); // creates the shared canvas; the result is not used
  }
  function paintOpeningPreview() {
    const d = editing.draft, wall = state.wallThickness || 0.15;
    // the opening alone, drawn the way the plan draws it, and standing in a short piece of wall
    const plan = $('oe-plan'), pc = plan.getContext('2d');
    const size = 224, reach = Math.max(G.dist(d.a, d.b) * 1.5, 1.2), scale = size / (reach * 1.7);
    const mid = G.mid(d.a, d.b);
    pc.setTransform(1, 0, 0, 1, 0, 0);
    pc.fillStyle = '#fbfbf8'; pc.fillRect(0, 0, size, size);
    const u = G.unit(G.sub(d.b, d.a));
    const piece = { id: 'oe-wall', layer: 't', type: 'wall', thick: wall, a: G.sub(d.a, G.mul(u, 0.6)), b: G.add(d.b, G.mul(u, 0.6)) };
    R.drawScene(pc, { elements: [piece, { ...d, layer: 't' }], layers: [{ id: 't', visible: true, opacity: 1 }], images: {}, units: state.units, wallThickness: wall },
      { x: size / 2 - mid.x * scale, y: size / 2 - mid.y * scale, scale, dpr: 1 }, size, size, { grid: false });
    try {
      ensureThumbGl();
      if (!solidThumb([piece, { ...d, layer: 't' }], $('oe-solid'))) { const c = $('oe-solid').getContext('2d'); c.clearRect(0, 0, 224, 224); }
    } catch (error) { /* the 3D picture is a nicety */ }
  }
  function openOpeningEditor() {
    const el = only();
    if (!el || !['door', 'window', 'sliding'].includes(el.type)) return;
    editing = { id: el.id, draft: { ...el } };
    const d = editing.draft, window_ = d.type === 'window';
    $('oe-title').textContent = window_ ? 'Window' : d.type === 'sliding' ? 'Sliding door' : 'Door';
    $('oe-width').value = lengthText(M.sizedDoor(d) ? M.doorSize(d) : G.dist(d.a, d.b));
    $('oe-height').value = optionalLength(d.tall);
    $('oe-sill').value = optionalLength(d.lift);
    for (const key of OE_KEYS) $(`oe-${key}`).value = d[key] != null ? String(d[key]) : '';
    $('oe-sill-row').hidden = !window_;
    $('oe-panes-row').hidden = !window_;
    $('oe-glaze-row').hidden = !window_;
    $('oe-bars-row').hidden = !window_;
    $('oe-leaf-row').hidden = window_;
    if (d.type === 'sliding' && !d.leaf) $('oe-leaf').value = 'glass'; // the plain one is all glass
    $('oe-casingW').value = d.casingW > 0 ? lengthText(d.casingW) : '';
    $('oe-casing-all').checked = false;
    for (const id of ['oe-casing-row', 'oe-casingW-row', 'oe-casing-all-row']) $(id).hidden = !trimDoors(d);
    casingWords();
    for (const key of ['winShape', 'winBars', 'winTrim']) $(`oe-${key}-row`).hidden = !window_;
    $('oe-well-row').hidden = !window_;
    showWell(d);
    $('oe-stair-row').hidden = window_;
    showStair(d);
    $('opening-edit').showModal();
    paintOpeningPreview();
  }
  function showWell(d) {
    const well = window.Grade.wellOf(d);
    $('oe-well').value = well ? well.shape : '';
    $('oe-well-fields').hidden = !well;
    if (!well) return;
    for (const key of ['out', 'side', 'drop']) $(`oe-well-${key}`).value = lengthText(well[key]) || '0';
    $('oe-well-material').value = well.material;
    $('oe-well-cover').value = well.cover;
  }
  const wellChange = (values) => opening((d) => ({ ...d, well: { ...(d.well || window.Grade.WELL), ...values } }));
  $('oe-well').addEventListener('change', (e) => {
    const shape = e.target.value;
    if (shape) wellChange({ shape });
    else opening((d) => { const next = { ...d }; delete next.well; return next; });
    if (editing) showWell(editing.draft);
  });
  for (const key of ['out', 'side', 'drop']) {
    $(`oe-well-${key}`).addEventListener('input', (e) => {
      const typed = e.target.value.trim(), value = typed === '0' ? 0 : U.parseLength(typed, state.units);
      if (value >= 0 && value <= 3) wellChange({ [key]: value });
    });
    $(`oe-well-${key}`).addEventListener('change', () => { if (editing) showWell(editing.draft); });
  }
  for (const key of ['material', 'cover']) $(`oe-well-${key}`).addEventListener('change', (e) => wellChange({ [key]: e.target.value }));
  function showStair(d) {
    const stair = window.Grade.stairOf(d);
    $('oe-stair').value = stair ? stair.turn : '';
    $('oe-stair-fields').hidden = !stair;
    if (!stair) return;
    for (const key of ['landing', 'width']) $(`oe-stair-${key}`).value = lengthText(stair[key]);
    $('oe-stair-landing-label').hidden = stair.turn !== 'out'; // along the wall, the landing is as deep as the stair is wide
    $('oe-stair-material').value = stair.material;
  }
  const stairChange = (values) => opening((d) => ({ ...d, stairwell: { ...(d.stairwell || window.Grade.STAIR), ...values } }));
  $('oe-stair').addEventListener('change', (e) => {
    const turn = e.target.value;
    if (turn) stairChange({ turn });
    else opening((d) => { const next = { ...d }; delete next.stairwell; return next; });
    if (editing) showStair(editing.draft);
  });
  for (const key of ['landing', 'width']) {
    $(`oe-stair-${key}`).addEventListener('input', (e) => {
      const value = U.parseLength(e.target.value.trim(), state.units);
      if (value >= 0.5 && value <= 4) stairChange({ [key]: value });
    });
    $(`oe-stair-${key}`).addEventListener('change', () => { if (editing) showStair(editing.draft); });
  }
  $('oe-stair-material').addEventListener('change', (e) => stairChange({ material: e.target.value }));
  function opening(change) {
    if (!editing) return;
    editing.draft = change(editing.draft);
    casingWords();
    paintOpeningPreview();
  }
  const sizeField = (id, key) => $(id).addEventListener('input', (e) => {
    const typed = e.target.value.trim(), value = typed ? U.parseLength(typed, state.units) : 0;
    if (typed && !(value > 0.02 && value <= 20)) return;
    opening((d) => { const next = { ...d }; if (value > 0) next[key] = value; else delete next[key]; return next; });
  });
  sizeField('oe-height', 'tall');
  sizeField('oe-sill', 'lift');
  sizeField('oe-casingW', 'casingW');
  $('oe-width').addEventListener('input', (e) => {
    const value = U.parseLength(e.target.value.trim(), state.units);
    if (!(value >= 0.2 && value <= 20)) return;
    opening((d) => ({ ...d, b: G.add(d.a, G.mul(G.unit(G.sub(d.b, d.a)), M.sizedDoor(d) ? G.dist(d.a, d.b) + value - M.doorSize(d) : value)) }));
  });
  for (const key of OE_KEYS) {
    $(`oe-${key}`).addEventListener('change', (e) => opening((d) => {
      const next = { ...d };
      if (!e.target.value && key === 'leaf' && d.type === 'sliding') next.leaf = 'shaker';
      else if (!e.target.value) delete next[key];
      else next[key] = key === 'panes' ? Number(e.target.value) : e.target.value;
      return next;
    }));
  }
  $('oe-ok').addEventListener('click', () => {
    if (editing) {
      const { id, draft } = editing;
      if ($('oe-casing-all').checked) { // the same trim round every door and window
        commit(state.elements.map((el) => {
          if (el.id === id) return draft;
          if (!['door', 'sliding', 'opening', 'window'].includes(el.type)) return el;
          const next = { ...el };
          for (const key of ['casing', 'casingW']) if (draft[key]) next[key] = draft[key]; else delete next[key];
          return next;
        }));
        refreshInspector();
      } else replaceElement(id, draft);
      say('Updated.');
    }
    editing = null;
    $('opening-edit').close();
  });
  $('oe-cancel').addEventListener('click', () => { editing = null; $('opening-edit').close(); });
  $('opening-edit').addEventListener('close', () => { editing = null; });
  $('sel-opening').addEventListener('click', openOpeningEditor);

  let libraryBuilt = false;
  let category = 'All';

  /* Thumbnails are drawn as they scroll into view; there are a few hundred. They queue, so a screenful of them
     never holds up a tap or a scroll. */
  const waiting = new Set();
  let drawingThumbs = false;
  function drawThumbs() {
    const began = performance.now();
    for (const target of waiting) {
      waiting.delete(target);
      if (!target.isConnected) continue;
      const box = target.getBoundingClientRect();
      if (box.bottom < -300 || box.top > window.innerHeight + 300) { seen.observe(target); continue; } // scrolled past
      target.prepend(thumbnail(target.entry));
      target.firstElementChild.nextElementSibling.remove();
      if (performance.now() - began > 12) break;
    }
    drawingThumbs = waiting.size > 0;
    if (drawingThumbs) setTimeout(drawThumbs, 0);
  }
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      waiting.add(target);
    }
    if (!drawingThumbs && waiting.size) { drawingThumbs = true; setTimeout(drawThumbs, 0); }
  }, { rootMargin: '200px' });

  function markLibrary() {
    const on = !$('library').hidden || !!placing;
    $('library-toggle').classList.toggle('on', on);
    // one blue button at a time
    document.querySelectorAll('.tools [data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(!on && b.dataset.tool === tool)));
  }

  /* The middle of the part of the plan that can be seen: not under the library or the item's own panel. Each
     further item added there steps aside a little so they do not pile up. */
  function centreOfView() {
    if (edit3d && edit3d.on) return middleInThree();
    const box = canvas.getBoundingClientRect();
    let left = box.left, right = box.right;
    const lib = $('library');
    // on a tablet the library closes and the panel for the new piece opens on the right: aim at what stays clear;
    // on a phone both are sheets across the bottom, so aim higher up instead
    const phone = box.width <= 600;
    if (stage.clientWidth < 1100 && !phone) right = box.right - 290;
    else if (!phone && !lib.hidden) { const r = lib.getBoundingClientRect(); if (r.left < box.left + box.width / 2) left = Math.max(left, r.right); else right = Math.min(right, r.left); }
    const at = toWorld({ x: (left + right) / 2 - box.left, y: box.height * (phone ? 0.28 : 0.5) });
    let n = 0;
    while (n < 12 && state.elements.some((e) => e.c && G.dist(e.c, { x: at.x + 0.35 * n, y: at.y + 0.35 * n }) < 0.2)) n++;
    return { x: at.x + 0.35 * n, y: at.y + 0.35 * n };
  }

  function itemButton(entry) {
    const button = control('button', { type: 'button' });
    button.entry = entry;
    button.append(control('i', { className: 'blank' }), control('span', { textContent: said(entry.title || entry.name) }));
    button.addEventListener('click', () => {
      const layer = activeLayer();
      if (!layer.visible || layer.locked) { say(`The layer "${layer.name}" cannot be drawn on. Change it under Layers.`); return; }
      placeItem(entry, centreOfView());
      if (edit3d && edit3d.on) showLibraryInThree(false); // the view behind it is what you want to see
    });
    if (entry.own) {
      const x = control('b', { className: 'model-x', textContent: '×', title: 'Remove this set' });
      x.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Remove your set “${entry.name}”? Copies already on a plan stay.`)) keepSets(mySets().filter((s) => s.name !== entry.name));
      });
      x.addEventListener('pointerdown', (e) => e.stopPropagation());
      button.append(x);
    }
    if (entry.model && !entry.picture) {
      const x = control('b', { className: 'model-x', textContent: '×', title: 'Remove this model' });
      x.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Remove ${entry.name} from this iPad? Any copies on a plan will show as an empty box.`)) { window.Models.remove(entry.model); localStorage.removeItem(`floorplan.model.${entry.model}`); }
      });
      x.addEventListener('pointerdown', (e) => e.stopPropagation());
      button.append(x);
    }
    dragFromLibrary(button, entry);
    seen.observe(button);
    return button;
  }

  /* Drag an item out of the library and drop it on the plan. A pen or mouse can go any way; a finger drags
     sideways, because up and down scrolls the list. */
  let dragged = null, justDragged = false;
  function dragFromLibrary(button, entry) {
    button.addEventListener('pointerdown', (e) => {
      if (e.button > 0 || dragged) return;
      dragged = { id: e.pointerId, x: e.clientX, y: e.clientY, live: false, touch: e.pointerType === 'touch', ghost: null };
    });
    button.addEventListener('pointermove', (e) => {
      if (!dragged || dragged.id !== e.pointerId) return;
      const dx = e.clientX - dragged.x, dy = e.clientY - dragged.y;
      if (!dragged.live) {
        const far = Math.hypot(dx, dy) > (dragged.touch ? 14 : 8);
        if (!far || (dragged.touch && Math.abs(dx) < Math.abs(dy))) return;
        dragged.live = true;
        try { button.setPointerCapture(e.pointerId); } catch { /* already gone */ }
        const ghost = control('div', { className: 'drag-ghost' });
        const picture = button.querySelector('canvas');
        if (picture) { const copy = document.createElement('canvas'); copy.width = picture.width; copy.height = picture.height; copy.getContext('2d').drawImage(picture, 0, 0); ghost.append(copy); }
        ghost.append(control('span', { textContent: said(entry.title || entry.name) }));
        document.body.append(ghost);
        dragged.ghost = ghost;
        $('library').classList.add('dragging');
      }
      dragged.ghost.style.transform = `translate(${e.clientX - 40}px, ${e.clientY - 40}px)`;
      const over = document.elementFromPoint(e.clientX, e.clientY);
      dragged.ghost.classList.toggle('ok', !!over && over === canvas);
      e.preventDefault();
    });
    const finish = (e, drop) => {
      if (!dragged || dragged.id !== e.pointerId) return;
      const { live, ghost } = dragged;
      dragged = null;
      if (!live) return;
      ghost.remove();
      $('library').classList.remove('dragging');
      justDragged = true;
      setTimeout(() => { justDragged = false; }, 0);
      const over = drop && document.elementFromPoint(e.clientX, e.clientY);
      if (over !== canvas) return;
      const layer = activeLayer();
      if (!layer.visible || layer.locked) { say(`The layer "${layer.name}" cannot be drawn on. Change it under Layers.`); return; }
      const rect = canvas.getBoundingClientRect();
      placeItem(entry, toWorld({ x: e.clientX - rect.left, y: e.clientY - rect.top }));
    };
    button.addEventListener('pointerup', (e) => finish(e, true));
    button.addEventListener('pointercancel', (e) => finish(e, false));
    button.addEventListener('click', (e) => { if (justDragged) e.stopImmediatePropagation(); }, true);
  }

  /* ---------- imported 3D models ---------- */

  const Mo = window.Models;
  let importing = null;
  const entryOf = (m) => ({ group: 'My models', name: m.name, type: 'furniture', style: 'model', model: m.id, w: m.w, h: m.h, tall: m.tall, words: ['import', '3d', 'model', 'mine'] });
  const SHIPPED_GROUP = 'Sweet Home 3D models';
  let shippedEntries = [];
  const shippedEntryOf = (e) => ({ group: SHIPPED_GROUP, name: e.name, type: 'furniture', style: 'model', model: `scopia-${e.id}`, w: e.w, h: e.d, tall: e.h,
    picture: `models/scopia/${e.id}.png`, words: [...(e.words || []), '3d', 'model', 'detailed', 'sweet home', 'scopia'] });
  const sizes = new Map(); // id -> { w, h, tall } the user chose
  function syncModelEntries() {
    for (let i = L.ITEMS.length - 1; i >= 0; i--) if (L.ITEMS[i].model) L.ITEMS.splice(i, 1);
    for (const e of shippedEntries) if (!L.ITEMS.some((i) => i.name === e.name)) L.ITEMS.push({ ...e, ...(JSON.parse(localStorage.getItem(`floorplan.model.${e.model}`) || 'null') || {}) });
    for (const m of Mo.all()) {
      const s = sizes.get(m.id) || JSON.parse(localStorage.getItem(`floorplan.model.${m.id}`) || 'null') || { w: m.dims.w, h: m.dims.d, tall: m.dims.h };
      L.ITEMS.push(entryOf({ ...m, ...s }));
    }
    libraryBuilt = false;
    if (!$('library').hidden) { buildLibrary(); filterLibrary(); }
  }
  if (Mo) {
    Mo.onChange(() => { lastBuilt.key = ''; window.Mesh3D?.forgetFloors(); syncModelEntries(); }); Mo.load();
    Mo.onArrival((model) => { // a model that was still on its way is now ready to draw, and its pieces to list
      lastBuilt.key = '';
      window.Mesh3D?.forgetFloors();
      draw();
      if ([...selected].some((id) => { const e = byId(id); return e && e.model === model.id; })) refreshInspector();
    });
    Mo.shippedList().then((list) => { shippedEntries = list.map(shippedEntryOf); if (shippedEntries.length) syncModelEntries(); });
  }

  function paintImport() {
    const m = importing.model;
    const pc = $('mi-plan').getContext('2d');
    pc.clearRect(0, 0, 224, 224); pc.fillStyle = '#fbfbf8'; pc.fillRect(0, 0, 224, 224);
    const top = Mo.topView(m, true), k = Math.min(200 / top.width, 200 / top.height);
    pc.drawImage(top, (224 - top.width * k) / 2, (224 - top.height * k) / 2, top.width * k, top.height * k);
    try {
      ensureThumbGl();
      const part = { id: 'mi', layer: 't', type: 'furniture', style: 'model', model: m.id, c: { x: 0, y: 0 }, w: m.dims.w, h: m.dims.d, tall: m.dims.h, angle: 0 };
      if (!solidThumb([part], $('mi-solid'))) $('mi-solid').getContext('2d').clearRect(0, 0, 224, 224);
    } catch (error) { /* the 3D picture is a nicety */ }
    const k2 = importing.width / m.dims.w;
    $('mi-size').textContent = `${lengthText(importing.width)} wide, ${lengthText(m.dims.d * k2)} deep, ${lengthText(m.dims.h * k2)} high`;
  }
  function rebuildImport() {
    const m = Mo.normalise(importing.raw, { zUp: $('mi-up').value === 'z', front: $('mi-front').value, name: importing.name, id: importing.id });
    importing.model = m;
    Mo.stage(m);
    paintImport();
  }
  /* Add from a photo: the AI names what it sees, you pick the closest piece, and it takes the photo's size and colour. */
  const Ph = window.Photo;
  let photoSaid = Ph.tidy(null), photoAsk = null;
  function photoChange(entry) {
    const size = $('photo-size').checked ? Ph.sizeFor(entry, photoSaid) : {};
    const colour = $('photo-colour').checked ? photoSaid.colour : '';
    return (element) => {
      let next = element;
      if (M.BOXED.includes(next.type) && !window.Stairs.is(next)) {
        next = { ...next, ...(size.w ? { w: size.w } : {}), ...(size.h && !next.round ? { h: size.h } : {}), ...(size.tall ? { tall: size.tall } : {}) };
        if (next.round && size.w) next.h = size.w;
        const kind = window.Redrawn.own(next) || (next.type === 'sofa' ? 'sofa' : next.style);
        if (colour && window.Redrawn.SOFT.includes(kind)) next = { ...next, upholstery: colour }; // sofas and soft chairs: the cloth
        else if (colour && next.style !== 'model' && window.Mesh3D) {
          try {
            const main = window.Mesh3D.colourAreas(next)[0];
            if (main) next = P.patch(next, main.key, { fill: colour });
          } catch (err) { console.warn(err); }
        }
      } else if (size.w && next.a && next.b) { // a door or window: as wide as in the photo
        const mid = (next.a.x + next.b.x) / 2;
        next = { ...next, a: { ...next.a, x: mid - size.w / 2 }, b: { ...next.b, x: mid + size.w / 2 } };
      }
      return next;
    };
  }
  function photoChoices() {
    const phrases = $('photo-what').value.trim() ? [$('photo-what').value, ...($('photo-what').value.toLowerCase() === photoSaid.name ? photoSaid.words : [])] : [];
    const found = Ph.suggest(L.ITEMS.filter(L.listed), phrases, photoSaid);
    $('photo-choices').replaceChildren(...found.map((entry) => {
      const button = control('button', { type: 'button' });
      const picture = thumbnail3d(entry);
      if (picture) button.append(framed(picture));
      button.append(control('span', { textContent: entry.title || entry.name }));
      button.addEventListener('click', () => {
        const layer = activeLayer();
        if (!layer.visible || layer.locked) { say(`The layer "${layer.name}" cannot be drawn on. Change it under Layers.`); return; }
        const change = photoChange(entry);
        $('photo-add').close();
        showLibrary(false);
        placeItem(entry, centreOfView(), false, change);
      });
      return button;
    }));
    if (!found.length && phrases.length) $('photo-choices').replaceChildren(control('p', { textContent: 'Nothing in the library by that name. Try a simpler word.' }));
  }
  /* A copy of the photo small enough to send. */
  function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
      const address = URL.createObjectURL(file), image = new Image();
      image.onload = () => {
        const k = Math.min(1, 640 / Math.max(image.width, image.height));
        const canvasCopy = control('canvas', { width: Math.max(1, Math.round(image.width * k)), height: Math.max(1, Math.round(image.height * k)) });
        const ctx = canvasCopy.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvasCopy.width, canvasCopy.height);
        ctx.drawImage(image, 0, 0, canvasCopy.width, canvasCopy.height);
        URL.revokeObjectURL(address);
        resolve(canvasCopy.toDataURL('image/jpeg', 0.82));
      };
      image.onerror = () => { URL.revokeObjectURL(address); reject(new Error('That file is not a picture this browser can read.')); };
      image.src = address;
    });
  }
  async function readPhoto(file) {
    if (photoAsk) photoAsk.abort();
    const mine = photoAsk = new AbortController();
    photoSaid = Ph.tidy(null);
    $('photo-what').value = '';
    $('photo-choices').replaceChildren();
    $('photo-preview').removeAttribute('src');
    $('photo-status').textContent = 'Reading the photo…';
    if (!$('photo-add').open) $('photo-add').showModal();
    try {
      const small = await shrinkPhoto(file);
      if (mine.signal.aborted) return;
      $('photo-preview').src = small;
      if (!await window.AI.permit()) {
        showKeyState();
        $('photo-status').textContent = 'External AI is off, so type what it is. You can switch it on under Options, AI.';
        return;
      }
      if (mine.signal.aborted) return;
      $('photo-status').textContent = 'Looking at the photo…';
      const said = Ph.tidy(await window.AI.photo(small, mine.signal));
      if (mine.signal.aborted) return;
      photoSaid = said;
      if (!$('photo-what').value) $('photo-what').value = said.name;
      const long = (m) => U.formatLength(m, state.units, state.precision);
      const about = [said.width && `about ${long(said.width)} wide`, said.height && `${long(said.height)} tall`].filter(Boolean).join(', ');
      $('photo-status').textContent = said.name ? `Looks like: ${said.name}${about ? `, ${about}` : ''}. Tap the closest one.` : 'Could not tell what it is. Type what it is.';
      photoChoices();
    } catch (err) {
      if (!mine.signal.aborted) $('photo-status').textContent = `${err.message} Type what it is instead.`;
    }
  }
  $('library-photo').addEventListener('click', () => $('photo-file').click());
  $('photo-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) readPhoto(file);
  });
  $('photo-what').addEventListener('input', photoChoices);
  $('photo-close').addEventListener('click', () => $('photo-add').close());
  $('photo-add').addEventListener('close', () => { if (photoAsk) photoAsk.abort(); });

  $('library-import').addEventListener('click', () => $('library-file').click());
  $('library-file').addEventListener('change', async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length || !Mo) return;
    if (!files.some((f) => /\.(glb|gltf|obj|dae|zip|kmz|skp)$/i.test(f.name))) { say('Import accepts .glb, .gltf, .obj and Collada .dae models, or a .zip holding one. Other formats such as .fbx, .stl or .usdz are not supported.'); return; }
    say('Reading the model…');
    try {
      const raw = await Mo.readFiles(files);
      const m0 = Mo.normalise(raw, {});
      importing = { raw, id: m0.id, name: raw.name.slice(0, 40), model: m0, width: Math.round(Math.max(0.05, m0.dims.w) * 100) / 100 };
      $('mi-name').value = importing.name;
      $('mi-up').value = 'y'; $('mi-front').value = '+z';
      $('mi-width').value = lengthText(importing.width);
      $('mi-note').textContent = `${raw.pos.length / 9 > 20000 ? 'A detailed model: ' : ''}${Math.round(raw.pos.length / 9).toLocaleString()} triangles. Check which way is up and which way is the front.`;
      $('mi-note').classList.remove('bad');
      Mo.stage(m0);
      $('model-import').showModal();
      paintImport();
      say('');
    } catch (error) {
      say(error.message || 'That model could not be read.');
    }
  });
  $('mi-up').addEventListener('change', rebuildImport);
  $('mi-front').addEventListener('change', rebuildImport);
  $('mi-name').addEventListener('input', (e) => { if (importing) importing.name = e.target.value.trim().slice(0, 40) || 'Model'; });
  $('mi-width').addEventListener('input', (e) => {
    const v = U.parseLength(e.target.value.trim(), state.units);
    if (!importing || !(v >= 0.02 && v <= 100)) return;
    importing.width = v;
    paintImport();
  });
  $('mi-ok').addEventListener('click', async () => {
    if (!importing) return;
    const { model, width, name } = importing, k = width / model.dims.w;
    const size = { w: width, h: model.dims.d * k, tall: model.dims.h * k };
    sizes.set(model.id, size);
    localStorage.setItem(`floorplan.model.${model.id}`, JSON.stringify(size));
    importing = null;
    $('model-import').close();
    await Mo.add({ ...model, name });
    showLibrary(true);
    category = 'My models';
    $('library-group').value = 'My models';
    filterLibrary();
    say(`${name} is in My models. Drag it onto the plan.`);
  });
  const dropImport = () => { if (importing) { Mo.remove(importing.id); importing = null; } };
  $('mi-cancel').addEventListener('click', () => $('model-import').close());
  $('model-import').addEventListener('close', dropImport);

  function section(name, entries) {
    const out = control('section', {});
    const grid = control('div', { className: 'library-grid' });
    grid.append(...entries.map(itemButton));
    out.dataset.group = name;
    out.append(control('h3', { textContent: name }));
    if (name === SHIPPED_GROUP) {
      const credit = control('p', { className: 'library-credit' });
      credit.append('3D models by ', control('a', { href: 'https://www.scopia.es', target: '_blank', rel: 'noopener', textContent: 'Scopia Visual Interfaces Systems, s.l.' }),
        ' and Space Mushrooms, shared under ', control('a', { href: 'https://creativecommons.org/licenses/by/3.0/', target: '_blank', rel: 'noopener', textContent: 'Creative Commons Attribution' }),
        '. Taken from ', control('a', { href: 'https://www.sweethome3d.com/freeModels.jsp', target: '_blank', rel: 'noopener', textContent: 'sweethome3d.com' }), '. Their image textures are replaced by plain colours. ', control('a', { href: 'https://github.com/jesuyanm/floor-plan-sketcher/blob/main/CREDITS.md', target: '_blank', rel: 'noopener', textContent: 'Every model and licence' }), '.');
      out.append(credit);
    }
    out.append(grid);
    return out;
  }

  /* Arrangements saved from a plan, kept on this device. */
  const MY_SETS = 'floorplan.mysets.v1';
  const mySets = () => {
    try {
      const kept = JSON.parse(localStorage.getItem(MY_SETS));
      return Array.isArray(kept) ? kept.filter((s) => s && s.name && Array.isArray(s.own)) : [];
    } catch (e) { return []; }
  };
  function keepSets(sets) {
    try { localStorage.setItem(MY_SETS, JSON.stringify(sets)); } catch (e) { say('There is no room left on this device to save that.'); return false; }
    libraryBuilt = false; // listed again next time the library is shown
    if (!$('library').hidden) { buildLibrary(); filterLibrary(); }
    return true;
  }
  $('sel-keep').addEventListener('click', () => {
    const chosen = state.elements.filter((e) => selected.has(e.id)), sets = mySets();
    const name = (window.prompt('Name this set. It will be listed in the library under My sets.', `My set ${sets.length + 1}`) || '').trim().slice(0, 60);
    if (!name) return;
    const set = L.ownSet(name, chosen);
    if (!set) { say('Choose furniture or cabinets to save as a set. Walls and rooms are not saved.'); return; }
    if (sets.some((s) => s.name === name) && !window.confirm(`Replace the set called “${name}”?`)) return;
    if (keepSets([set, ...sets.filter((s) => s.name !== name)])) say(`${name} saved. Find it in the library under My sets.`);
  });

  function buildLibrary() {
    const everything = [...mySets(), ...L.SETS, ...L.ITEMS.filter((i) => L.listed(i))];
    const recent = recentNames().map((n) => everything.find((i) => i.name === n)).filter(Boolean);
    const old = $('library-list').querySelector('[data-group="Used lately"]');
    if (old) old.remove();
    if (!libraryBuilt) {
      libraryBuilt = true;
      const groups = new Map();
      for (const entry of everything) {
        if (!groups.has(entry.group)) groups.set(entry.group, []);
        groups.get(entry.group).push(entry);
      }
      // the parts of the kitchen are kept side by side, in the order you would fit one out
      const names = [...groups.keys()], first = names.findIndex((n) => L.KITCHEN_GROUPS.includes(n));
      const others = names.filter((n) => !L.KITCHEN_GROUPS.includes(n));
      others.splice(Math.max(0, names.slice(0, first).filter((n) => !L.KITCHEN_GROUPS.includes(n)).length), 0, ...L.KITCHEN_GROUPS.filter((n) => groups.has(n)));
      const sorted = new Map(others.map((n) => [n, groups.get(n)]));
      groups.clear();
      for (const [n, entries] of sorted) groups.set(n, entries);
      $('library-list').replaceChildren(...[...groups].map(([name, entries]) => section(name, entries)));
      $('library-group').replaceChildren(new Option(`All ${everything.length} items`, 'All'), ...[...groups.keys()].map((n) => new Option(n, n)));
      $('library-cats').replaceChildren(...['All', ...groups.keys()].map(categoryButton));
      markCategory();
    }
    if (recent.length) $('library-list').prepend(section('Used lately', recent));
  }

  /* The kinds of item down the side of the library, each with its picture. */
  const CATEGORY_ICONS = { All: 'all', 'My sets': 'save', 'Ready-made rooms': 'home', Doors: 'door', Windows: 'window', Bedroom: 'bed', 'Seats and built-ins': 'chair', 'Mudroom and entry': 'mudroom',
    Kids: 'kids', Living: 'sofa', Plants: 'plant', Decor: 'decor', Rugs: 'rug', 'Curtains and blinds': 'curtain', Dining: 'dining', Office: 'office', Kitchen: 'kitchen', Bathroom: 'bath',
    'Laundry and utility': 'laundry', 'Heating and cooling': 'heat', Lighting: 'light', Electrical: 'power', 'Stairs and structure': 'stairs',
    Outdoor: 'tree', Pools: 'pool', 'Decks and ground': 'deck', Garden: 'plant', 'Gym and leisure': 'gym', 'Garage and vehicles': 'car',
    'Shop and restaurant': 'shop', Mirrors: 'mirror', 'Makeup and dressing': 'brush', 'Niche and special': 'niche', 'People and pets': 'people',
    'Plan symbols': 'symbol', 'My models': 'cube', 'Base cabinets': 'cabinet', 'Corner cabinets': 'corner', 'Wall cabinets': 'wallcab', 'Pantry and tall': 'larder',
    'Islands and counters': 'island', 'Sinks and taps': 'tap', 'Ranges and cooktops': 'range', 'Ovens and microwaves': 'oven', 'Range hoods': 'hoodic',
    'Fridges and dishwashers': 'fridgeic', 'Backsplashes and shelves': 'wall', 'On the counter': 'kitchen' };
  function categoryButton(name) {
    const button = control('button', { type: 'button' });
    const picture = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    picture.setAttribute('class', 'ic');
    picture.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', `#i-${CATEGORY_ICONS[name] || (/yard|outdoor|garden/i.test(name) ? 'tree' : /room/i.test(name) ? 'home' : 'all')}`);
    picture.append(use);
    button.append(picture, control('span', { textContent: name === 'All' ? 'Everything' : name }));
    button.dataset.group = name;
    button.addEventListener('click', () => {
      $('library-group').value = name;
      $('library-group').dispatchEvent(new Event('change'));
    });
    return button;
  }
  function markCategory() {
    const searching = !!$('library-search').value.trim();
    for (const button of $('library-cats').children) button.setAttribute('aria-pressed', String(!searching && button.dataset.group === category));
  }

  function filterLibrary() {
    markCategory();
    const words = $('library-search').value.trim();
    let found = 0;
    for (const part of $('library-list').querySelectorAll('section')) {
      const group = part.dataset.group;
      // a search looks everywhere; otherwise only the chosen part is shown
      const wanted = words ? group !== 'Used lately' : category === 'All' || category === group;
      let any = false;
      for (const button of part.querySelectorAll('button')) {
        const entry = button.entry;
        button.hidden = !wanted || (!!words && !L.matches(entry, words, L.KITCHEN_GROUPS.includes(entry.group) ? 'kitchen' : ''));
        any = any || !button.hidden;
        if (!button.hidden) found++;
      }
      part.hidden = !any;
    }
    $('library-none').hidden = found > 0;
  }

  let keptSearch = ''; // what was being looked for when the library closed itself
  function showLibrary(open) {
    if (open) { buildLibrary(); closePopups(); selected.clear(); refreshInspector(); draw(); }
    if (open && assist && assist.isOpen() && stage.clientWidth < 1100) assist.close();
    $('library').hidden = !open;
    $('library-toggle').setAttribute('aria-expanded', String(open));
    markLibrary();
    if (open) { $('library-search').value = keptSearch; keptSearch = ''; filterLibrary(); }
  }
  $('library-group').addEventListener('change', (e) => {
    category = e.target.value;
    $('library-search').value = '';
    filterLibrary();
    $('library-list').scrollTop = 0;
  });

  /* 2D or 3D previews, chosen before picking. */
  const markLibraryView = () => {
    for (const [id, view] of [['library-2d', '2d'], ['library-3d', '3d']]) $(id).setAttribute('aria-pressed', String(libraryView === view));
  };
  const setLibraryView = (view) => {
    if (view === libraryView) return;
    libraryView = view;
    localStorage.setItem(LIBVIEW_KEY, view);
    markLibraryView();
    for (const button of $('library-list').querySelectorAll('button')) {
      const first = button.firstElementChild;
      if (first && first.tagName === 'CANVAS') first.replaceWith(control('i', { className: 'blank' }));
      seen.unobserve(button);
      seen.observe(button);
    }
  };
  $('library-2d').addEventListener('click', () => setLibraryView('2d'));
  $('library-3d').addEventListener('click', () => setLibraryView('3d'));
  markLibraryView();
  $('library-toggle').addEventListener('click', () => showLibrary($('library').hidden));
  $('library-close').addEventListener('click', () => showLibrary(false));
  $('library-search').addEventListener('input', filterLibrary);
  $('library-search').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const exact = L.find(e.target.value);
    const buttons = [...$('library-list').querySelectorAll('button')];
    const button = buttons.find((b) => b.entry === exact) || buttons.find((b) => !b.hidden);
    if (button) { button.click(); canvas.focus(); }
  });

  function deleteSelected() {
    if (!selected.size) return;
    const wall = pickedWall();
    if (wall) { deleteWall(wall); return; }
    const gone = carried();
    const next = without(state.elements, gone);
    selected.clear();
    commit(next);
  }

  /* The arrow keys move what is picked: an inch (1 cm) at a time, or a foot (10 cm) with Shift. A wall picked on
     its own is pushed by itself, and a door or window slides along its wall. Holding a key is one undo step. */
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function nudge(key, far, repeat) {
    const feet = state.units === 'ft', step = far ? (feet ? U.FOOT : 0.1) : feet ? U.INCH : 0.01;
    let d = { x: ARROWS[key][0] * step, y: ARROWS[key][1] * step };
    const wall = pickedWall();
    let next, ids = null;
    if (wall) {
      const edge = { id: wall.el.id, index: wall.index };
      next = E.pushEdge(state.elements, edge, d, 1e-4, 1e-4, 0);
      wallPick = { id: edge.id, index: edge.now ?? edge.index };
    }
    else {
      ids = carried();
      const lone = only();
      if (lone && lone.space) return; // a walled-off space goes where its walls are
      if (lone && OPENING_TYPES.includes(lone.type)) {
        const u = G.unit(G.sub(lone.b, lone.a));
        d = G.mul(u, G.dot(d, u));
      }
      if (G.len(d) < 1e-6) return;
      next = state.elements.map((e) => (ids.has(e.id) ? M.translate(e, d) : e));
    }
    const steps = history.past.length;
    commit(next);
    if (repeat && steps) history.past.pop();
    if (ids) restAll(ids);
    refreshInspector();
    draw();
  }

  /* ---------- pointer input ---------- */

  const hitAt = (world, interior) => {
    const hit = M.hitTest(pickable(), world, 10 / view.scale, interior);
    if (hit && hit.type !== 'room' && !M.isGround(hit)) return hit;
    // a small item is easy to miss with a fingertip: the nearest one within a thumb's reach is taken
    const reach = 22 / view.scale;
    let near = null, best = Infinity;
    for (const el of pickable()) {
      if (!M.BOXED.includes(el.type) || M.isGround(el) || Math.max(el.w, el.h) * view.scale > 60) continue;
      const d = G.dist(el.c, world) - Math.min(el.w, el.h) / 2;
      if (d < reach && d < best) { best = d; near = el; }
    }
    return near || hit;
  };

  const inkElement = (pts) => ({ type: 'ink', pts, brush: brush.type, color: brush.color,
    pressure: state.pressure && brush.type === 'pen',
    width: (brush.size * (brush.type === 'highlighter' ? 5 : brush.type === 'marker' ? 2 : 1)) / view.scale });
  const inkPoint = (ev) => ({ ...toWorld(local(ev)), p: ev.pointerType === 'pen' ? ev.pressure : 0.5 });

  function eraseAt(world) {
    const hit = hitAt(world, false);
    if (!hit) return;
    if (!action.erased) {
      history.past.push(snapshot()); // one drag is one undo step
      history.future.length = 0;
      action.erased = true;
    }
    const gone = withNotes([hit.id]);
    state.elements = without(state.elements, gone);
    for (const id of gone) selected.delete(id);
    hoverId = null;
    changed();
  }

  function startPinch() {
    if (action) clearTimeout(action.hold);
    // a second finger means "move the page", so drop whatever the first one started
    if (action && action.kind === 'move' && !action.edge && action.moved) {
      state.elements = state.elements.map((e) => action.originals.get(e.id) || e);
      history.past.pop();
      changed();
    }
    if (action && (action.kind === 'handle' || action.kind === 'bend' || (action.kind === 'move' && action.edge)) && action.moved) {
      state.elements = action.elements;
      history.past.pop();
      changed();
    }
    const [a, b] = [...pointers.values()];
    action = { kind: 'pinch', distance: G.dist(a, b), center: G.mid(a, b) };
  }

  /* Click takes the whole object, including parts touching it. Clicking one part of
     it again picks just that part. Shift adds or removes. Empty space drags a box. */
  const groupFor = (hit) => {
    if (hit.group) return pickable().filter((e) => e.group === hit.group);
    if (hit.note) return state.elements.filter((e) => e.note === hit.note); // a written word is one thing
    // a room or a wall is picked on its own, so its size and thickness can be set
    return state.together && !['room', 'wall', 'curve'].includes(hit.type) ? M.groupOf(pickable(), hit) : [hit];
  };

  let grabbed = false; // the selection was gathered with a box or the lasso
  let lastPick = 0;

  /* The item after `current` among those lying one over another at this spot. */
  function beneath(world, current) {
    const stack = [];
    for (let pool = pickable(); ;) {
      const hit = M.hitTest(pool, world, 10 / view.scale);
      if (!hit || !M.BOXED.includes(hit.type) || M.isGround(hit)) break;
      stack.push(hit);
      pool = pool.filter((e) => e !== hit);
    }
    const i = stack.findIndex((e) => e.id === current.id);
    return stack.length > 1 && i >= 0 ? stack[(i + 1) % stack.length] : null;
  }

  function startSelect(hit, world, adding) {
    corner = null;
    if (!hit || adding) grabbed = true;
    if (!hit) {
      const keep = adding ? [...selected] : [];
      if (!adding) selected.clear();
      action = tool === 'lasso' ? { kind: 'lasso', pts: [world], keep } : { kind: 'box', from: world, to: world, keep };
    } else if (adding) {
      const group = groupFor(hit);
      const remove = selected.has(hit.id);
      for (const el of group) if (remove) selected.delete(el.id); else selected.add(el.id);
      action = null;
    } else {
      const again = selected.has(hit.id);
      if (!again) select(tool === 'lasso' && !hit.note && !hit.group ? [hit] : groupFor(hit));
      if (!again && hit.style === 'floorfill') { // floor stays put until it has been clicked; then it can be dragged
        action = null;
        refreshInspector();
        return;
      }
      // tapping what is already picked reaches the next thing under the finger; not on the second tap of a double-tap
      const slow = performance.now() - lastPick > 450;
      lastPick = performance.now();
      action = {
        cycle: again && slow && selected.size === 1 && selected.has(hit.id) ? hit : null,
        kind: 'move', from: world, moved: false, narrow: again && selected.size > 1 && !hit.note && (!hit.group || hit.part) ? hit : null,
        originals: new Map([...carried()].map((id) => [id, byId(id)])),
      };
    }
    refreshInspector();
  }

  const resting = new Map(); // fingers on the glass, with where the page was when each one landed
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => resting.delete(e.pointerId));
  /* The Pencil has landed, so whatever was already touching was the hand that holds it: its gesture is dropped,
     and the page is put back if that hand had only just moved it. */
  function dropHand(now) {
    if (!resting.size || (action && !['pan', 'pinch', 'person'].includes(action.kind))) return;
    const first = [...resting.values()][0];
    for (const id of resting.keys()) pointers.delete(id);
    resting.clear();
    action = null;
    fingerDown = null;
    if (now - first.time < 700) { Object.assign(view, first.view); draw(); }
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = local(e), world = toWorld(p);
    if (tool === 'draw' || tool === 'ink') $('empty').hidden = true; // the first-drawing notes get out of the way of the pen
    if (e.pointerType === 'pen' && fingerMoves) { penSeen = true; dropHand(e.timeStamp); }
    if (e.pointerType === 'touch') resting.set(e.pointerId, { time: e.timeStamp, view: { ...view } });
    // only a lone finger can be a tap; a second one means the page is being pinched
    if (e.pointerType === 'touch') fingerDown = pointers.size ? null : { x: p.x, y: p.y, time: e.timeStamp };
    // a palm resting on the glass must not disturb the stylus
    if (e.pointerType === 'touch' && action && action.byPen) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    pointers.set(e.pointerId, p);
    if (pointers.size === 2) { startPinch(); draw(); return; }
    if (pointers.size > 2) return;
    submitLabel();
    canvas.focus({ preventScroll: true });

    // tapping a warning mark says what is wrong there
    const warned = !placing && !pasting && !linking && e.button === 0 && !spaceDown
      && (['select', 'lasso', 'pan'].includes(tool) || (penSeen && e.pointerType === 'touch')) && warningAt(p);
    if (warned) {
      say(`${warned.level === 'tip' ? 'Tip: ' : warned.level === 'code' ? 'Code: ' : ''}${warned.text.charAt(0).toUpperCase()}${warned.text.slice(1)}`);
      fingerDown = null;
      pointers.delete(e.pointerId);
      // the mark sits on the piece it is about, so it is chosen too, ready to move
      if (selecting() && (warned.ids || []).length) { select([warned.ids[0]]); refreshInspector(); draw(); }
      return;
    }

    // a piece the Design Assistant is suggesting can be dragged to a better place before it is accepted
    const suggested = assist && !placing && !pasting && e.button === 0 && !spaceDown && !(penSeen && e.pointerType === 'touch') && assist.grab(world, 22 / view.scale);
    if (suggested) {
      action = { kind: 'suggest', suggested, byPen: e.pointerType === 'pen', down: { x: p.x, y: p.y, time: e.timeStamp } };
      return;
    }

    // the person can be picked up with a finger, or with the Pencil when it is not drawing
    if (personShown() && !placing && !pasting && e.button === 0 && !spaceDown
      && (['select', 'lasso', 'pan'].includes(tool) || (penSeen && e.pointerType === 'touch'))) {
      const turning = G.dist(p, turnDot()) < 16, moving = !turning && G.dist(p, toScreen(state.person)) < 20;
      if (turning || moving) {
        action = { kind: 'person', turning, down: { x: p.x, y: p.y, time: e.timeStamp } };
        return;
      }
    }
    if (e.button === 1 || e.button === 2 || spaceDown || tool === 'pan' || (penSeen && e.pointerType === 'touch')) {
      action = { kind: 'pan', last: p, down: { x: p.x, y: p.y, time: e.timeStamp } };
      return;
    }
    if (linking) {
      linkAt(world);
      pointers.delete(e.pointerId);
      return;
    }
    if (pasting) {
      pasteAt(world);
      pointers.delete(e.pointerId);
      return;
    }
    if (placing) {
      const layer = activeLayer();
      if (!layer.visible || layer.locked) say(`The layer "${layer.name}" cannot be drawn on. Change it under Layers.`);
      else placeItem(placing, world);
      pointers.delete(e.pointerId);
      return;
    }

    if (tool === 'draw' || tool === 'write') rejoin(world);
    // Drawing again while a question is open keeps the earlier stroke as ink.
    if (pending) answer(pending.result.candidates.findIndex((c) => c.key === 'sketch'));
    labelForm.hidden = true;
    closeChip();

    const layer = activeLayer();
    if (['draw', 'ink', 'write', 'label', 'measure'].includes(tool) && (!layer.visible || layer.locked)) {
      say(`The layer "${layer.name}" is ${layer.locked ? 'locked' : 'hidden'}. Change it under Layers.`);
      return;
    }
    if (held.length) { // a letter that carries on keeps waiting; anything else is settled now
      if (tool === 'draw' && carriesOn(world)) clearTimeout(heldTimer);
      else releaseHeld();
    }
    let pullFrom = null; // a wall that a point could be pulled out of
    let handle = selecting() && selected.size ? handleAt(world, e.pointerType) : null;
    // dragging the + on a wall moves the wall; tapping it adds a corner
    const plus = handle && handle.kind === 'add' && dragMode !== 'pull' ? handle : null;
    if (plus) handle = null;
    if (plus && e.button !== 5) {
      const same = !!wallPick && wallPick.id === plus.id && wallPick.index === plus.index;
      action = { kind: 'move', from: world, moved: false, originals: new Map(), edge: { id: plus.id, index: plus.index }, plus, same };
      wallPick = { id: plus.id, index: plus.index };
    } else if (e.button === 5) { // the eraser end of a stylus
      action = { kind: 'erase', erased: false };
      eraseAt(world);
    } else if (handle) {
      action = { kind: 'handle', handle, from: world, moved: false, elements: state.elements, ids: [...selected], turning: [...carried()], newId: M.uid() };
    } else if (tool === 'draw') {
      action = { kind: 'stroke', pts: [world] };
    } else if (tool === 'write' || tool === 'label') {
      clearTimeout(wordTimer); // still writing
      action = { kind: 'write', pts: [world] };
    } else if (tool === 'ink') {
      action = { kind: 'ink', pts: [inkPoint(e)] };
    } else if (tool === 'scale') {
      action = { kind: 'scale', from: world, to: world };
    } else if (tool === 'measure') {
      const from = measurePoint(world);
      action = { kind: 'measure', from, to: from };
    } else if (tool === 'erase') {
      action = { kind: 'erase', erased: false };
      eraseAt(world);
    } else {
      const hit = hitAt(world, true);
      // with the lasso, only something already selected is dragged; otherwise a loop begins
      let grab = hit;
      if (tool === 'lasso' && !e.shiftKey) { // drag only when the pen is on a selected thing itself
        const on = hitAt(world, false);
        grab = on && selected.has(on.id) ? on : null;
      }
      const adding = e.shiftKey || e.ctrlKey || e.metaKey;
      const gathered = grab && grabbed && selected.has(grab.id); // dragging a boxed or lassoed set moves it all
      startSelect(grab, world, adding);
      wallPick = null;
      if (gathered && !adding && tool === 'select' && action && selected.size === 1 && grab.type === 'room') {
        action.tapWall = E.edgeAt(pickable(), grab, world, 18 / view.scale);
      }
      if (grab && !adding && !gathered && tool === 'select' && action) {
        grabbed = false;
        action.edge = E.edgeAt(pickable(), grab, world, 18 / view.scale);
        // any wall can have a point pulled out of it, even one standing alone
        pullFrom = action.edge || (grab.type === 'wall' && Math.min(G.dist(world, grab.a), G.dist(world, grab.b)) > 18 / view.scale
          ? { id: grab.id, index: 0 } : null);
        wallPick = pullFrom;
      }
    }
    if (action) {
      action.byPen = e.pointerType === 'pen';
      action.down = { x: p.x, y: p.y, time: e.timeStamp };
    }
    if (pullFrom && action) {
      const started = { byPen: action.byPen, down: action.down };
      if (dragMode === 'pull') startPull(pullFrom, world, started);
      else if (dragMode === 'bend') {
        select([byId(pullFrom.id)]);
        action = { kind: 'bend', edge: pullFrom, from: world, moved: false, elements: state.elements, ...started };
      }
    }
    if (selecting()) refreshInspector();
    draw();
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = local(e), world = toWorld(p);
    if (action && action.byPen && e.pointerType === 'touch') return;
    if (e.pointerType !== 'touch') pointedAt = world;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    if (action && action.down) action.travel = Math.max(action.travel || 0, G.dist(p, action.down));
    if (action && action.travel > 6) clearTimeout(action.hold);
    if (action && action.kind === 'suggest') { if (action.travel > 4) action.suggested.move(world); return; }

    if (action && action.kind === 'pinch') {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      const center = G.mid(a, b), distance = G.dist(a, b);
      view.x += center.x - action.center.x;
      view.y += center.y - action.center.y;
      zoomAt(center, distance / (action.distance || distance));
      action.center = center;
      action.distance = distance;
      return;
    }

    if (action && action.kind === 'person') {
      personPlaced = true;
      state.person = action.turning ? { ...state.person, yaw: yawTo(state.person, world) } : { ...state.person, x: world.x, y: world.y };
      draw();
      return;
    }

    if (!action) {
      const hit = ['draw', 'ink', 'write', 'scale', 'pan', 'measure'].includes(tool) || placing ? null : hitAt(world, tool !== 'erase');
      const id = hit ? hit.id : null;
      if (id !== hoverId) { hoverId = id; draw(); }
      return;
    }

    if (action.kind === 'stroke' || action.kind === 'write') {
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of events.length ? events : [e]) action.pts.push(toWorld(local(ev)));
    } else if (action.kind === 'ink') {
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of events.length ? events : [e]) action.pts.push(inkPoint(ev));
    } else if (action.kind === 'scale') {
      action.to = world;
    } else if (action.kind === 'measure') {
      action.to = measurePoint(world, action.from);
    } else if (action.kind === 'pan') {
      view.x += p.x - action.last.x;
      view.y += p.y - action.last.y;
      action.last = p;
      holdPage();
      placePopups();
    } else if (action.kind === 'box') {
      action.to = world;
      select(M.within(pickable(), action.from, world));
      for (const id of action.keep) selected.add(id);
      refreshInspector();
    } else if (action.kind === 'erase') {
      eraseAt(world);
    } else if (action.kind === 'lasso') {
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of events.length ? events : [e]) action.pts.push(toWorld(local(ev)));
    } else if (action.kind === 'bend') {
      if (!action.moved && G.dist(world, action.from) * view.scale < 4) return;
      if (!action.moved) { history.past.push(snapshot()); history.future.length = 0; action.moved = true; }
      state.elements = E.bendEdge(action.elements, action.edge, world);
      refreshInspector();
    } else if (action.kind === 'handle') {
      if (!action.moved && G.dist(world, action.from) * view.scale < 4) return;
      if (!action.moved) { history.past.push(snapshot()); history.future.length = 0; action.moved = true; }
      dragHandleTo(world);
    } else if (action.kind === 'move') {
      let d = G.sub(world, action.from);
      if (!action.moved && G.len(d) * view.scale < 4) return;
      if (!action.moved) {
        history.past.push(snapshot());
        history.future.length = 0;
        action.moved = true;
        if (action.edge) { // push this one wall rather than carrying the whole shape
          action.elements = state.elements;
          select([byId(action.edge.id)]);
          refreshInspector();
        }
      }
      if (action.edge) {
        state.elements = E.pushEdge(action.elements, action.edge, d, state.snap, fineStep(), gridReach(),
          snapFeel().hug ? { reach: within(snapFeel().hug), thickness: state.wallThickness } : null);
        // a step put into a wall shifts the count of the sides after it
        wallPick = { id: action.edge.id, index: action.edge.now ?? action.edge.index };
        draw();
        return;
      }
      // what rides on something else that is moving follows it, so it does not count as moving on its own
      const leads = [...action.originals.values()].filter((e) => !(e.sits && action.originals.has(e.sits)));
      const lone = leads.length === 1 ? leads[0] : null;
      const raw = d;
      d = lone && M.BOXED.includes(lone.type) ? G.snapPoint(d, fineStep()) : loosely(d); // furniture ignores the grid
      // rooms and walls click onto the edges and corners of their neighbours, ahead of the grid
      const shapes = [...action.originals.values()].filter((e) => e.type === 'room' || e.type === 'wall');
      if (shapes.length && snapFeel().corner) {
        const reach = Math.min(0.5, Math.max(0.1, (snapFeel().corner * 2.5) / view.scale));
        const mine = shapes.flatMap((e) => Mg.cornersOf(e).map((p) => ({ x: p.x + raw.x, y: p.y + raw.y })));
        const near = visible().filter((e) => !action.originals.has(e.id)).map(Mg.cornersOf);
        const fit = Mg.snapShift(mine, near, reach);
        d = { x: fit.dx === null ? d.x : raw.x + fit.dx, y: fit.dy === null ? d.y : raw.y + fit.dy };
      }
      if (!lone && !shapes.length && snapFeel().wall) {
        const shift = flushShift(leads.map((e) => M.translate(e, d)), visible().filter((e) => !action.originals.has(e.id)), 0.15);
        d = { x: d.x + shift.x, y: d.y + shift.y };
      }
      const single = !!lone;
      const rest = single ? visible().filter((el) => !action.originals.has(el.id)) : [];
      let led = null;
      if (single) { // a lone door, window or piece of furniture clings to walls
        const moved = M.translate(lone, d);
        led = M.BOXED.includes(moved.type) ? settle(moved, rest) : E.snapToWall(moved, rest, 0.15); // a door catches only close to a wall
        // out in the open, one a few degrees off square is taken to be meant square
        if (M.BOXED.includes(moved.type) && led === moved && snapFeel().wall) {
          const quarter = Math.PI / 2, square = Math.round((moved.angle || 0) / quarter) * quarter;
          const off = (moved.angle || 0) - square;
          if (off && Math.abs(off) < (4 * Math.PI) / 180) led = { ...moved, angle: square };
        }
      }
      // riders keep their place on the lead, turning with it if a wall turned it
      const ride = (el) => {
        const o = lone.c, turn = (led.angle || 0) - (lone.angle || 0);
        const off = G.sub(el.c, o), cs = Math.cos(turn), sn = Math.sin(turn);
        const c = { x: led.c.x + off.x * cs - off.y * sn, y: led.c.y + off.x * sn + off.y * cs };
        return { ...el, c, angle: ((el.angle || 0) + (led.angle || 0) - (lone.angle || 0)) };
      };
      state.elements = state.elements.map((el) => {
        if (!action.originals.has(el.id)) return el;
        const from = action.originals.get(el.id);
        if (!single) return M.translate(from, d);
        if (from.id === lone.id) return led;
        return led.c && lone.c && from.c ? ride(from) : M.translate(from, d);
      });
    }
    draw();
  });

  /* Two quick taps in the same place swap between the eraser and the last tool. */
  function doubleTapped(e, done) {
    if (!state.doubleTap || !done.down || !['draw', 'ink', 'erase'].includes(tool)) return false;
    const p = local(e);
    // a tap never travels; a quick letter o ends where it began but is not one
    if (e.timeStamp - done.down.time > 250 || done.travel > 8 || G.dist(p, done.down) > 8) { lastTap = null; return false; }
    const second = lastTap && e.timeStamp - lastTap.time < 400 && G.dist(p, lastTap) < 30;
    const first = lastTap;
    lastTap = second ? null : { x: p.x, y: p.y, time: e.timeStamp, past: history.past.length };
    if (!second) return false;
    // whatever the first tap left behind, such as a dot of ink, is taken back
    if (tool !== 'erase' && history.past.length === first.past + 1) { restore(history.past.pop()); changed(); }
    if (tool === 'erase') setTool(toolBeforeErase);
    else { toolBeforeErase = tool; closePopups(); setTool('erase'); }
    say(tool === 'erase' ? 'Eraser. Double-tap to go back.' : 'Eraser put away.');
    return true;
  }

  function endPointer(e) {
    if (!pointers.delete(e.pointerId)) return;
    const done = action;
    if (!done) return;
    if (done.kind === 'pinch') { if (!pointers.size) action = null; return; }
    action = null;
    clearTimeout(done.hold);
    if (done.kind === 'person') { fingerDown = null; save(); draw(); return; }
    if (done.kind === 'suggest') { fingerDown = null; done.suggested.drop(e.type === 'pointercancel'); return; }
    // whatever was last clicked, moved or drawn is where the person goes to stand
    if (e.type === 'pointerup' && !['pan', 'erase', 'scale'].includes(done.kind)) { standBy(toWorld(local(e))); saveSoon(); }
    if (e.type === 'pointerup' && doubleTapped(e, done)) { draw(); return; }
    if (done.kind === 'handle') {
      if (done.handle.kind === 'extend' && byId(done.newId)) { wallPick = null; select([byId(done.newId)]); }
      corner = done.handle.kind === 'point' ? { id: done.handle.id, index: done.handle.index } : null;
      if (done.pulled && done.moved) { // the new corner can be removed again
        wallPick = null;
        const el = byId(done.handle.id);
        if (el && el.type === 'room') corner = { id: el.id, index: done.handle.index + 1 };
      }
      if (done.moved) changed();
      else refreshInspector();
    }
    if (done.kind === 'bend') {
      if (done.moved) changed();
      else refreshInspector();
    }
    if (e.type !== 'pointercancel') {
      if (done.kind === 'stroke') drawStroke(done.pts);
      if (done.kind === 'write') word.push(done.pts);
      if (done.kind === 'lasso') { // a tap with the lasso picks what is under the pen
        const wide = G.bbox(done.pts);
        const tapped = Math.max(wide.w, wide.h) * view.scale < 10;
        const hit = tapped && hitAt(done.pts[0], true);
        // a handwritten word or a group comes whole, however little of it was touched
        const caught = tapped ? (hit ? [hit] : []) : E.lasso(pickable(), done.pts);
        const found = [...new Set(caught.flatMap((el) => (el.note || el.group ? groupFor(el) : [el])))];
        select(done.keep.map(byId).filter(Boolean).concat(found));
        grabbed = true;
        wallPick = hit && hit.type === 'room' ? E.edgeAt(pickable(), hit, done.pts[0], 18 / view.scale) : null;
        refreshInspector();
      }
      if (done.kind === 'ink') {
        // a tap leaves a dot
        const pts = done.pts.length > 1 ? done.pts : [done.pts[0], done.pts[0]];
        commit(state.elements.concat(onActive({ id: M.uid(), label: '', ...inkElement(pts) })));
      }
      if (done.kind === 'scale' && G.dist(done.from, done.to) * view.scale > 20) openScale(done.from, done.to);
      if (done.kind === 'measure' && G.dist(done.from, done.to) * view.scale > 12) {
        commit(state.elements.concat(onActive({ id: M.uid(), type: 'measure', label: '', a: done.from, b: done.to })));
      }
    }
    if (tool === 'write' || tool === 'label') waitForWord(); // also restarts after a cancelled stroke
    if (tool === 'draw') waitForLetters();
    if (done.plus && !done.moved && e.type === 'pointerup' && !done.same && byId(done.plus.id).type === 'room') {
      corner = null;
      refreshInspector(); // the first tap on a wall's + only picks the wall
    } else if (done.plus && !done.moved && e.type === 'pointerup') {
      const next = E.dragHandle(state.elements, done.plus, done.plus.p, M.uid());
      corner = done.plus.kind === 'add' ? { id: done.plus.id, index: done.plus.index + 1 } : null;
      commit(next);
      refreshInspector();
    }
    if (done.tapWall && !done.moved && e.type === 'pointerup') {
      wallPick = done.tapWall;
      grabbed = false;
      refreshInspector();
    }
    if (done.kind === 'move' && done.moved) { if (done.originals) restAll(new Set(done.originals.keys())); changed(); }
    else if (done.kind === 'move' && done.narrow && e.type === 'pointerup') {
      select([done.narrow]);
      refreshInspector();
    } else if (done.kind === 'move' && done.cycle && e.type === 'pointerup') {
      const next = beneath(done.from, done.cycle);
      if (next) { select(groupFor(next)); refreshInspector(); }
    }
    draw();
  }
  canvas.addEventListener('pointerup', endPointer);
  /* With a Pencil in use fingers move the page, but a plain tap still closes what is open. */
  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || !penSeen || !fingerDown || pointers.size) return;
    const at = local(e), still = G.dist(at, fingerDown) < 10 && e.timeStamp - fingerDown.time < 500;
    fingerDown = null;
    if (still && linking) linkAt(toWorld(at));
    else if (still && pasting) pasteAt(toWorld(at));
    else if (still) { standBy(toWorld(at)); save(); dismiss(); }
  });
  function dismiss() {
    selected.clear();
    wallPick = null;
    corner = null;
    $('menu').open = false;
    $('layers-menu').open = false;
    showLibrary(false);
    closePopups();
    refreshInspector();
    draw();
  }
  $('sel-close').addEventListener('click', dismiss);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => { if (!action && hoverId) { hoverId = null; draw(); } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const type of ['touchstart', 'touchmove']) {
    canvas.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }

  canvas.addEventListener('dblclick', (e) => {
    if (tool !== 'select' || handleAt(toWorld(local(e)), 'mouse')) return;
    const world = toWorld(local(e));
    const hit = hitAt(world, true);
    if (hit) openLabel(hit, world);
  });

  /* A mouse wheel zooms. Two fingers sliding on a touchpad move the page, and pinching them (which arrives as a
     wheel turn with Ctrl held) zooms. Shift with the wheel moves sideways. */
  function panBy(dx, dy) {
    view.x += dx; view.y += dy;
    holdPage();
    closeChip();
    placePopups();
    draw();
  }
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * unit, dy = e.deltaY * unit;
    if (e.ctrlKey) { zoomAt(local(e), Math.exp(-dy * 0.012)); return; } // pinch on a touchpad
    const mouseWheel = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 50 && Number.isInteger(dy));
    if (mouseWheel && !e.shiftKey) zoomAt(local(e), Math.exp(-dy * 0.0015));
    else panBy(-(dx || (e.shiftKey ? dy : 0)), e.shiftKey && !dx ? 0 : -dy);
  }, { passive: false });
  // Safari on a Mac sends a pinch as a gesture instead
  let pinched = 1;
  canvas.addEventListener('gesturestart', (e) => { e.preventDefault(); pinched = 1; });
  canvas.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    const box = canvas.getBoundingClientRect();
    zoomAt({ x: (e.clientX || box.width / 2 + box.left) - box.left, y: (e.clientY || box.height / 2 + box.top) - box.top }, (e.scale || 1) / pinched);
    pinched = e.scale || 1;
  });

  /* ---------- scroll bars ---------- */

  /* Along the bottom and the right edge. Each stands for the plan plus room around it; dragging a thumb moves the
     page, and tapping the track moves it a screenful. */
  const bars = {};
  for (const axis of ['x', 'y']) {
    const track = control('div', { className: `scrollbar scroll-${axis}` });
    const thumb = control('div', { className: 'thumb' });
    track.append(thumb);
    track.setAttribute('aria-hidden', 'true');
    stage.append(track);
    bars[axis] = { track, thumb };
  }
  function scrollExtent() {
    const pts = visible().flatMap(M.outline);
    const box = pts.length ? G.bbox(pts) : { minX: 0, minY: 0, maxX: 20, maxY: 15 };
    const vw = stage.clientWidth / view.scale, vh = stage.clientHeight / view.scale;
    const left = -view.x / view.scale, top = -view.y / view.scale;
    return {
      x: { min: Math.min(box.minX, left) - vw * 0.5, max: Math.max(box.maxX, left + vw) + vw * 0.5, view: vw, at: left },
      y: { min: Math.min(box.minY, top) - vh * 0.5, max: Math.max(box.maxY, top + vh) + vh * 0.5, view: vh, at: top },
    };
  }
  let frozenExtent = null; // while a thumb is held, its scale stays put
  function updateScrollbars() {
    const ext = frozenExtent || scrollExtent();
    for (const axis of ['x', 'y']) {
      const { track, thumb } = bars[axis], e = ext[axis];
      const length = axis === 'x' ? track.clientWidth : track.clientHeight;
      const size = Math.max(36, Math.min(length, (length * e.view) / (e.max - e.min)));
      const room = Math.max(1, length - size), span = Math.max(1e-6, e.max - e.min - e.view);
      const offset = Math.max(0, Math.min(room, ((e.at - e.min) / span) * room));
      if (axis === 'x') { thumb.style.width = `${size}px`; thumb.style.transform = `translateX(${offset}px)`; }
      else { thumb.style.height = `${size}px`; thumb.style.transform = `translateY(${offset}px)`; }
      track.dataset.size = String(Math.round(size)); track.dataset.room = String(Math.round(room));
    }
  }
  for (const axis of ['x', 'y']) {
    const { track, thumb } = bars[axis];
    let drag = null;
    thumb.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      thumb.setPointerCapture(e.pointerId);
      frozenExtent = scrollExtent();
      drag = { from: axis === 'x' ? e.clientX : e.clientY, ext: frozenExtent, at: frozenExtent[axis].at };
      track.classList.add('held');
    });
    thumb.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const room = Number(track.dataset.room) || 1, ext = drag.ext[axis];
      const delta = ((axis === 'x' ? e.clientX : e.clientY) - drag.from) / room * (ext.max - ext.min - ext.view);
      const next = drag.at + delta;
      if (axis === 'x') view.x = -next * view.scale; else view.y = -next * view.scale;
      holdPage(); closeChip(); placePopups(); draw();
    });
    const done = () => { drag = null; frozenExtent = null; track.classList.remove('held'); draw(); };
    thumb.addEventListener('pointerup', done);
    thumb.addEventListener('pointercancel', done);
    track.addEventListener('pointerdown', (e) => {
      if (e.target !== track) return;
      const r = track.getBoundingClientRect(), p = axis === 'x' ? e.clientX - r.left : e.clientY - r.top;
      const offset = Number(thumb.style.transform.replace(/[^0-9.]/g, '')) || 0;
      const page = (axis === 'x' ? stage.clientWidth : stage.clientHeight) * 0.85 * (p > offset ? -1 : 1);
      panBy(axis === 'x' ? page : 0, axis === 'y' ? page : 0);
    });
  }

  /* ---------- tools, keys, menu ---------- */

  const HINTS = {
    draw: 'Draw shapes and I will tidy them up, or print a word such as door.',
    select: 'Click an object or drag a box. Shift-click adds. Drag dots to reshape or turn. Arrow keys nudge.',
    erase: 'Click or drag across things to remove them. Undo brings them back.',
    label: 'Write a label straight onto the plan. It stays in your handwriting.',
    pan: 'Drag to move around the page.',
    ink: 'Freehand ink. Nothing is auto-corrected.',
    write: 'Write a word such as door, bed or kitchen, then lift the pen for a moment.',
    lasso: 'Draw round or across things to select them. Drag a selected one to move them all.',
    scale: 'Drag along something on the image whose real length you know.',
    measure: 'Drag from one point to another. Ends catch on corners and wall faces.',
  };

  function setTool(next) {
    if (viewOnly && next !== 'pan') next = 'pan';
    submitLabel();
    if (next !== tool) readWord(); // finish what was being written
    if (next !== 'draw') releaseHeld();
    tool = next;
    hoverId = null;
    placing = null;
    setPasting(false);
    corner = null;
    wallPick = null;
    dragMode = 'move';
    if (!selecting()) selected.clear();
    document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === next)));
    markLibrary();
    canvas.dataset.cursor = next;
    $('brushbar').hidden = next !== 'ink';
    $('selectbar').hidden = next !== 'select';
    $('scale-form').hidden = true;
    $('hint').textContent = HINTS[next];
    refreshInspector();
    draw();
  }
  document.querySelectorAll('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));

  $('undo').addEventListener('click', undo);
  $('redo').addEventListener('click', redo);
  $('zoom-in').addEventListener('click', () => zoomAt({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 }, 1.25));
  $('zoom-out').addEventListener('click', () => zoomAt({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 }, 0.8));
  $('zoom-level').addEventListener('click', fit);

  window.addEventListener('keydown', (e) => {
    // shortcuts must not change the plan behind them; with the plan beside the 3D view they work, except while in it
    if (($('three').open && (!workspace || !workspace.docked() || $('three').contains(e.target))) || $('backups').open || $('account').open || $('start').open) return;
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox';
    if (e.key === 'Escape') {
      clearTimeout(wordTimer);
      clearTimeout(heldTimer);
      word = [];
      held = [];
      closePopups();
      setPasting(false);
      selected.clear();
      refreshInspector();
      $('menu').open = false;
      $('layers-menu').open = false;
      if (placing) setTool(tool);
      showLibrary(false);
      if (tool === 'scale') setTool('select');
      return;
    }
    if (typing) return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (key === 'y') { e.preventDefault(); redo(); }
      if (key === 'a') { e.preventDefault(); setTool('select'); select(pickable()); refreshInspector(); }
      if (key === 'd') { e.preventDefault(); duplicateSelected(); }
      if (key === 'c' && selected.size) { e.preventDefault(); copySelected(); }
      if (key === 'v' && clip) { e.preventDefault(); pasteAt(pointedAt || middleOfView()); }
      return;
    }
    if (pending && /^[1-9]$/.test(key)) { answer(Number(key) - 1); return; }
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SUMMARY') {
      spaceDown = true;
      e.preventDefault();
    }
    const shortcut = { d: 'draw', p: 'ink', v: 'select', s: 'lasso', w: 'write', e: 'erase', l: 'label', h: 'pan', m: 'measure' }[key];
    if (shortcut) { showLibrary(false); setTool(shortcut); }
    if (key === 'b') { e.preventDefault(); showLibrary($('library').hidden); if (!$('library').hidden) $('library-search').focus(); }
    if (key === 'delete' || key === 'backspace') deleteSelected();
    if (ARROWS[e.key] && selected.size && !e.altKey) { e.preventDefault(); nudge(e.key, e.shiftKey, e.repeat); }
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceDown = false; });
  window.addEventListener('blur', () => { spaceDown = false; });

  $('opt-auto').addEventListener('change', (e) => { state.autocorrect = e.target.checked; closePopups(); save(); });
  $('opt-together').addEventListener('change', (e) => { state.together = e.target.checked; selected.clear(); save(); refreshInspector(); draw(); });
  $('opt-doubletap').addEventListener('change', (e) => { state.doubleTap = e.target.checked; lastTap = null; save(); });
  $('opt-pressure').addEventListener('change', (e) => { state.pressure = e.target.checked; save(); });
  for (const box of document.querySelectorAll('[data-show]')) {
    box.addEventListener('change', () => {
      state.show = { ...state.show, [box.dataset.show]: box.checked };
      if (box.dataset.show === 'names' && state.elements.some((e) => 'nameShown' in e)) {
        commit(state.elements.map((e) => {
          if (!('nameShown' in e)) return e;
          const { nameShown, ...rest } = e;
          return rest;
        }));
      } else save();
      if (box.dataset.show === 'names') refreshInspector();
      draw();
    });
  }
  $('opt-snap').addEventListener('change', (e) => { state.snapping = e.target.value; save(); });
  $('opt-finger').addEventListener('change', (e) => {
    fingerMoves = penSeen = e.target.checked;
    try { localStorage.setItem(FINGER, fingerMoves ? 'on' : 'off'); } catch { /* not kept */ }
    say(fingerMoves ? 'Fingers move the page. The Pencil draws.' : 'Fingers draw too.');
  });
  const setDrawing = (change) => {
    Object.assign(drawing, change);
    Render.setDrawing(drawing);
    try { localStorage.setItem(DRAWING_KEY, JSON.stringify(drawing)); } catch { /* not kept */ }
    draw();
  };
  $('opt-walls').addEventListener('change', (e) => setDrawing({ walls: e.target.value }));
  $('opt-weight').addEventListener('change', (e) => setDrawing({ weight: Number(e.target.value) }));
  $('draft').setAttribute('aria-pressed', String(drafting));
  $('draft').addEventListener('click', () => {
    drafting = !drafting;
    $('draft').setAttribute('aria-pressed', String(drafting));
    Render.setDraft(drafting);
    try { localStorage.setItem(DRAFT_KEY, drafting ? 'on' : 'off'); } catch { /* not kept */ }
    draw();
  });
  $('opt-colour').addEventListener('change', (e) => {
    colour = e.target.checked;
    Render.setColour(colour);
    try { localStorage.setItem(COLOUR_KEY, colour ? 'on' : 'off'); } catch { /* not kept */ }
    draw();
  });
  $('opt-hold').addEventListener('change', (e) => {
    state.holdOrigin = e.target.checked;
    save();
    holdPage();
    placePopups();
    draw();
  });
  $('opt-lock').addEventListener('change', (e) => {
    state.lockWalls = e.target.checked;
    selected.clear();
    save();
    refreshInspector();
    draw();
    say(state.lockWalls ? 'Walls, rooms, doors and windows are locked.' : 'Walls unlocked.');
  });

  /* ---------- the list of what is in the plan ---------- */

  const area = (m2) => R.formatArea(m2, state.units);
  const size = (m) => (m > 0 ? U.formatLength(m, state.units, state.precision) : '');

  const OPENING_TYPES = ['door', 'sliding', 'opening', 'window'];
  const itemName = (el) => (OPENING_TYPES.includes(el.type) ? (L.match(el) || {}).name || M.TYPE_NAMES[el.type]
    : nameOf(el) === M.TYPE_NAMES[el.type] ? (L.match(el) || {}).name || nameOf(el) : nameOf(el));

  /* The room a point is in; an open-plan area names the spot before the room around it does. */
  /* The floor the list is being worked out for: the one on screen, or each in turn for the whole house. */
  let listing = null;
  const listed = () => (listing ? listing.shown : visible());
  const listedAll = () => (listing ? listing.all : state.elements);
  function roomNamer() {
    const rooms = listed().filter((e) => e.type === 'room').map((r, i) => ({ r, name: r.label || `Room ${i + 1}`, ring: M.ring(r) }));
    rooms.sort((a, b) => !!b.r.zone - !!a.r.zone);
    return (p) => (rooms.find((q) => G.pointInPolygon(p, q.ring)) || { name: '' }).name;
  }

  /* Items alike in name, size and room are counted together. Doors and windows are counted for the whole floor. */
  function inventory(openings) {
    const items = new Map(), roomAt = roomNamer();
    for (const el of listed()) {
      const opening = OPENING_TYPES.includes(el.type);
      if (opening !== openings || (!opening && !M.BOXED.includes(el.type))) continue;
      const name = itemName(el);
      const row = [el.label && el.label !== name ? `${name} (${el.label})` : name,
        size(opening ? (M.sizedDoor(el) ? M.doorSize(el) : G.dist(el.a, el.b)) : el.w), size(opening ? el.tall : el.h), size(opening ? el.lift : el.tall)];
      if (!opening) row.unshift(roomAt(el.c));
      const key = row.join('|');
      if (!items.has(key)) items.set(key, { count: 0, row });
      items.get(key).count++;
    }
    return [...items.values()].sort((a, b) => a.row[0].localeCompare(b.row[0]) || a.row[1].localeCompare(b.row[1]))
      .map((v) => (openings ? [v.count, ...v.row] : [v.row[0], v.count, ...v.row.slice(1)]));
  }

  const walledOff = (room) => listedAll().reduce((sum, z) => sum + (z.space === room.id ? G.polygonArea(z.pts) : 0), 0);

  function roomList() {
    return listed().filter((e) => e.type === 'room').map((room, i) => {
      const around = M.ring(room);
      const wall = room.zone ? 0 : state.wallThickness; // an open-plan area is measured to its own edges
      const inside = W.roomSizes(around, wall, room.pts).inside;
      // what is walled off inside a room is listed on its own, not counted twice
      const walled = room.zone ? 0 : walledOff(room);
      return { name: room.label || `Room ${i + 1}`, w: size(inside.w), h: size(inside.h), m2: W.insideArea(around, room.space ? 0 : wall) - walled };
    });
  }

  const FLOOR_NAMES = { chevron: 'Chevron wood', herringbone: 'Herringbone wood', paleoak: 'Pale oak', limestone: 'Limestone', tile: 'Tile', marble: 'Marble', wood: 'Wood boards', slab: 'Concrete', grass: 'Grass', deck: 'Decking', water: 'Water' };
  /* What each room takes: flooring, ceiling, wall paint and trim. Open-plan areas are part of their room. */
  function materialList() {
    const openings = listed().filter((e) => OPENING_TYPES.includes(e.type));
    const total = { floor: 0, ceiling: 0, paint: 0, baseboard: 0, crown: 0 }, floors = new Map();
    const length = (m) => size(m) || '–', flat = (m2) => (m2 > 0 ? area(m2) : '–');
    const rows = listed().filter((e) => e.type === 'room' && (!e.zone || e.space)).map((room, i) => {
      const kind = room.floor || R.floorKind(room.label), outdoor = ['grass', 'deck', 'water'].includes(kind);
      const m = window.Checks.roomMaterials(room, openings, {
        usual: state.wallThickness, tall: listing ? listing.tall : wallHeight(), gaps: window.Mesh3D.gapsIn, height: window.Mesh3D.heights, outdoor,
      });
      const own = room.lay && window.Flooring.spec(room, R.floorKind(room.label));
      const finish = (own && `${window.Flooring.TYPES[own.type].name}, ${window.Flooring.PATTERNS[own.pattern].toLowerCase()}`)
        || window.MatLib.get(room.floorLib)?.name || FLOOR_NAMES[kind] || 'Wood boards';
      if (room.space) { // a walled-off space: its own flooring; its walls are counted with the room around it
        const floor = G.polygonArea(room.pts);
        total.floor += floor;
        floors.set(finish, (floors.get(finish) || 0) + floor);
        return [room.label || `Room ${i + 1}`, finish, flat(floor), '–', '–', '–', '–'];
      }
      m.floor = Math.max(0, m.floor - walledOff(room));
      for (const key of Object.keys(total)) total[key] += m[key];
      floors.set(finish, (floors.get(finish) || 0) + m.floor);
      const walls = window.MatLib.get(room.wallLib)?.name;
      return [room.label || `Room ${i + 1}`, finish, flat(m.floor), walls ? `${flat(m.paint)}, ${walls}` : flat(m.paint), flat(m.ceiling), length(m.baseboard), length(m.crown)];
    });
    if (rows.length) rows.push(['All rooms', '', flat(total.floor), flat(total.paint), flat(total.ceiling), length(total.baseboard), length(total.crown)]);
    return { rows, order: orderRows(total, floors), total, floors };
  }
  function orderRows(total, floors) {
    const length = (m) => size(m) || '–';
    const order = [...floors].map(([name, m2]) => [/floor|tile|parquet|paving|mosaic/i.test(name) ? name : `${name} flooring`, area(m2), 'Add about 10% for cutting and waste']);
    if (total.paint > 0) order.push(['Wall paint', `${window.Checks.litres(total.paint)} L`, `${window.Checks.COATS} coats`]);
    if (total.ceiling > 0) order.push(['Ceiling paint', `${window.Checks.litres(total.ceiling)} L`, `${window.Checks.COATS} coats`]);
    if (total.paint + total.ceiling > 0) order.push(['Drywall, walls and ceilings', area(total.paint + total.ceiling), 'Add about 10% for cuts. Bathrooms need moisture-resistant board']);
    if (total.baseboard > 0) order.push(['Baseboard', length(total.baseboard), 'Add about 10% for cuts']);
    if (total.crown > 0) order.push(['Crown moulding', length(total.crown), 'Add about 10% for cuts']);
    return order;
  }

  const ITEM_HEADS = ['Room', 'Count', 'Item', 'Width', 'Depth', 'Height'];
  const OPENING_HEADS = ['Count', 'Door or window', 'Width', 'Height', 'Off floor'];
  const ROOM_HEADS = ['Room', 'Inside width', 'Inside depth', 'Floor area'];
  const MATERIAL_HEADS = ['Room', 'Floor finish', 'Flooring', 'Wall paint', 'Ceiling', 'Baseboard', 'Crown'];
  const ORDER_HEADS = ['Material', 'Amount', 'Note'];
  const MATERIAL_NOTE = 'Worked out from the drawing, with doors and windows taken out of the walls. Paint is at 10 m² a litre. Walls standing on their own are not counted. Measure on site before ordering.';

  /* Each part of the list: a heading, its columns, its rows and what to say when there are none. */
  /* Every floor's list put together: quantities added up, and each row saying which floor it is on. */
  function houseSections() {
    const floors = window.Floors.all(state, state.wallThickness);
    const total = { floor: 0, ceiling: 0, paint: 0, baseboard: 0, crown: 0 }, finishes = new Map(), parts = [[], [], [], []];
    try {
      for (const f of floors) {
        const open = new Set((f.layers || []).filter((l) => l.visible === false).map((l) => l.id));
        listing = { shown: f.elements.filter((e) => !open.has(e.layer)), all: f.elements, tall: f.height };
        const got = materialList();
        for (const key of Object.keys(total)) total[key] += got.total[key];
        for (const [name, m2] of got.floors) finishes.set(name, (finishes.get(name) || 0) + m2);
        const where = (cell) => (cell ? `${f.name}: ${cell}` : f.name);
        parts[0].push(...got.rows.slice(0, -1).map(([room, ...rest]) => [where(room), ...rest]));
        parts[1].push(...roomList().map((r) => [where(r.name), r.w, r.h, area(r.m2)]));
        parts[2].push(...inventory(false).map(([room, ...rest]) => [where(room), ...rest]));
        parts[3].push(...inventory(true).map(([count, ...rest]) => [count, `${rest[0]} (${f.name})`, ...rest.slice(1)]));
      }
    } finally { listing = null; }
    const flat = (m2) => (m2 > 0 ? area(m2) : '–');
    if (parts[0].length) parts[0].push(['All rooms', '', flat(total.floor), flat(total.paint), flat(total.ceiling), size(total.baseboard) || '–', size(total.crown) || '–']);
    return [
      ['To order', ORDER_HEADS, orderRows(total, finishes), 'Draw a room to see what it takes.'],
      outsideSection(),
      ['Materials by room', MATERIAL_HEADS, parts[0], 'No rooms drawn yet.'],
      ['Room sizes', ROOM_HEADS, parts[1], 'No rooms drawn yet.'],
      ['Furniture and objects', ITEM_HEADS, parts[2], 'Nothing placed yet. Add things from the Library.'],
      ['Doors and windows', OPENING_HEADS, parts[3], 'No doors or windows yet.'],
    ];
  }
  const manyFloors = () => (state.floors || []).length > 1;

  /* What the outside of the whole house takes, whichever floor is being looked at. The working out is fetched when
     the list is first opened. */
  function outsideRows() {
    if (!window.Takeoff) return [];
    const got = window.Takeoff.outside(window.Floors.all(state, state.wallThickness), state.roof, state.wallThickness);
    if (!got.foundation) return [];
    const length = (m) => size(m) || '–';
    return [
      got.roofing > 0 ? ['Roofing', area(got.roofing), 'Sloping area. Add about 10% for waste, ridge and starter'] : ['Roofing', '–', 'Choose a roof under Floors to measure it'],
      ['Siding or cladding', area(got.cladding), 'Outside walls and gables, less doors and windows. Add about 10%'],
      ...(got.eaves > 0 ? [['Gutter, along the eaves', length(got.eaves), 'Downpipes and corners are extra']] : []),
      ['Foundation, round the outside', length(got.foundation), 'Length only: depth and footings are a designer’s'],
    ];
  }
  const outsideSection = () => ['Outside of the whole house', ORDER_HEADS, outsideRows(), 'Draw a room to see what it takes.'];

  function listSections() {
    if (manyFloors() && $('list-all').checked) return houseSections();
    const materials = materialList();
    return [
      ['To order', ORDER_HEADS, materials.order, 'Draw a room to see what it takes.'],
      outsideSection(),
      ['Materials by room', MATERIAL_HEADS, materials.rows, 'No rooms drawn yet.'],
      ['Room sizes', ROOM_HEADS, roomList().map((r) => [r.name, r.w, r.h, area(r.m2)]), 'No rooms drawn yet.'],
      ['Furniture and objects', ITEM_HEADS, inventory(false), 'Nothing placed yet. Add things from the Library.'],
      ['Doors and windows', OPENING_HEADS, inventory(true), 'No doors or windows yet.'],
    ];
  }
  const listParts = () => [...listSections().flatMap(([title, heads, rows, none]) => [control('h3', { textContent: title }),
    rows.length ? table(heads, rows) : control('p', { textContent: none })]), control('p', { textContent: MATERIAL_NOTE })];

  function table(heads, rows) {
    const out = control('table', {});
    const line = (cells, tag) => {
      const tr = control('tr', {});
      tr.append(...cells.map((c) => control(tag, { textContent: c })));
      return tr;
    };
    out.append(line(heads, 'th'), ...rows.map((r) => line(r, 'td')));
    return out;
  }

  function showList() {
    closePopups();
    $('menu').open = false;
    $('list-all-row').hidden = !manyFloors();
    $('list-title').textContent = manyFloors() && $('list-all').checked ? 'Materials and items, all floors' : 'Materials and items on this floor';
    $('list-body').replaceChildren(...listParts());
    $('list-save').disabled = $('list-print').disabled = !listSections().some(([, , rows]) => rows.length);
    $('list').showModal();
  }

  /* ---------- clearance warnings ---------- */

  let checked = { from: null, units: '', list: [] };
  /* The floor under the one being drawn, and how far up this one is, for headroom over its stairs. */
  function stairsBelow() {
    const Fl = window.Floors, floors = Fl.all(state, state.wallThickness);
    const i = floors.findIndex((f) => f.id === (state.floor || Fl.GROUND));
    if (i <= 0) return null;
    return { elements: floors[i - 1].elements, climb: Fl.climbIn(floors, floors[i - 1].id), slab: Fl.slabOf(floors[i]) };
  }
  /* Worked out again only when the plan changes. Hidden layers are checked too: hiding one changes nothing found. */
  const checksElectric = () => (typeof state.show.electrical === 'boolean' ? state.show.electrical : state.elements.some(window.Electric.is));
  const houseFacts = () => (window.Advice ? window.Advice.clean(state.design) : state.design)?.facts || {};
  function clearances() {
    const units = `${!!(window.Fit && window.Mesh3D)}|${state.show.electrical}|${state.units}|${state.precision}|${state.wallThickness}|${climb()}|${drop()}|${JSON.stringify(houseFacts())}`;
    // while something is being drawn or dragged the marks stay as they were, so the drag stays smooth
    if (!action && (checked.from !== state.elements || checked.units !== units)) {
      checked = {
        from: state.elements, units,
        list: window.Checks.warnings(state.elements, {
          facts: houseFacts(),
          usual: state.wallThickness, electric: state.show.electrical, len: (m) => size(m) || '0', below: stairsBelow(), climb: climb(), drop: drop(),
          describe: (el) => ({ name: itemName(el), group: (L.match(el) || {}).group || '' }),
        }),
      };
    }
    return checked.list;
  }
  /* How much each warning matters, most first, and the colour and mark that say so. */
  const LEVELS = { code: ['Possible code issue (not verified)', '#c0392b', '!'], block: ['Gets in the way', '#e8741c', '!'],
    info: ['Missing information', '#6b5b95', '?'], tip: ['Comfort tips, not code', '#3b7ab8', 'i'] };
  const shownWarnings = () => (state.show.tips === false ? clearances().filter((w) => w.level !== 'tip') : clearances());
  const warningAt = (p) => (state.show.warnings === false || drafting ? null : shownWarnings().find((w) => G.dist(p, toScreen(markAt(w))) < 16));
  /* Where a mark is drawn: a mark about a whole room would cover its name and area, so it sits just above them. */
  let spotsFor = null, nameSpots = [];
  function markAt(w) {
    if (spotsFor !== state.elements) {
      spotsFor = state.elements;
      nameSpots = spotsFor.filter((e) => e.type === 'room').map((e) => R.nameSpot(e, spotsFor));
    }
    const s = toScreen(w.at);
    for (const spot of nameSpots) {
      const c = toScreen(spot);
      if (Math.abs(s.x - c.x) < 55 && s.y - c.y > -19 && s.y - c.y < 32) return { x: w.at.x, y: w.at.y + (c.y - 24 - s.y) / view.scale };
    }
    return w.at;
  }

  function drawWarnings(px) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${13 * px}px system-ui, sans-serif`;
    // the gravest are drawn last, so they sit on top
    const rank = Object.keys(LEVELS);
    for (const w of [...shownWarnings()].sort((p, q) => rank.indexOf(q.level) - rank.indexOf(p.level))) {
      const at = markAt(w), { level } = w;
      const [, colour, mark] = LEVELS[level];
      ctx.beginPath();
      ctx.arc(at.x, at.y, 9 * px, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.fill();
      ctx.lineWidth = 1.5 * px;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillText(mark, at.x, at.y + 0.5 * px);
    }
    ctx.restore();
  }

  $('warnings-electric').addEventListener('change', (e) => {
    state.show = { ...state.show, electrical: e.target.checked };
    save();
    draw();
    $('warnings').close();
    showWarnings();
  });
  function showWarnings() {
    closePopups();
    $('menu').open = false;
    const list = shownWarnings(), body = $('warnings-body');
    $('warnings-electric').checked = checksElectric();
    $('warnings-source').hidden = !checksElectric();
    body.replaceChildren(...(list.length ? [] : [control('p', { textContent: 'These checks found nothing on this floor. Not everything is checked.' })]));
    const lists = {};
    for (const [level, [title, colour]] of Object.entries(LEVELS)) {
      const found = list.filter((w) => w.level === level);
      if (!found.length) continue;
      const head = control('h3', { textContent: `${title} (${found.length})` });
      head.style.color = colour;
      lists[level] = control('ul', {});
      body.append(head, lists[level]);
    }
    for (const w of list) {
      const button = control('button', { type: 'button', textContent: w.text.charAt(0).toUpperCase() + w.text.slice(1) });
      button.addEventListener('click', () => { // show the place on the plan
        $('warnings').close();
        view.x = stage.clientWidth / 2 - w.at.x * view.scale;
        view.y = stage.clientHeight / 2 - w.at.y * view.scale;
        state.show = { ...state.show, warnings: true };
        document.querySelector('[data-show="warnings"]').checked = true;
        draw();
      });
      button.style.borderLeft = `6px solid ${LEVELS[w.level][1]}`;
      const row = control('li', {});
      row.append(button);
      if (w.fix) {
        const fix = control('button', { type: 'button', textContent: `Make this door ${w.fix.inches} in wide` });
        fix.addEventListener('click', () => {
          const width = w.fix.inches * 0.0254;
          commit(state.elements.map((el) => (el.id === w.fix.id
            ? { ...el, b: G.add(el.a, G.mul(G.unit(G.sub(el.b, el.a)), G.dist(el.a, el.b) + width - M.doorSize(el))) } : el)));
          refreshInspector();
          showWarnings();
        });
        row.append(fix);
      }
      lists[w.level].append(row);
    }
    if (!$('warnings').open) $('warnings').showModal();
  }
  $('opt-warnings').addEventListener('click', showWarnings);

  /* ---------- the Design Assistant ---------- */

  /* Only the elements of the floors that changed are written back, all in one step to undo. */
  function takeFloors(next) {
    const here = state.floor || Fl.GROUND;
    const now = next.find((f) => f.id === here) || {};
    const floors = state.floors.map((f) => {
      const found = f.id !== here && next.find((n) => n.id === f.id);
      return found ? { ...f, elements: found.elements, layers: found.layers } : f;
    });
    commit(now.elements || state.elements, now.layers || state.layers, { floors });
  }
  const mountAssist = () => {
    assist = window.Assist.mount({
      floors: () => floorsNow(),
      floorId: () => state.floor || Fl.GROUND,
      selected: () => [...selected],
      design: () => state.design,
      setDesign: (design) => { state.design = design; save(); draw(); },
      options: () => ({ usual: state.wallThickness, len: (m) => size(m) || '0', describe: (el) => ({ name: itemName(el), group: (L.match(el) || {}).group || '' }),
        preset: window.Efficiency.PRESETS[prefs().use] || prefs().custom || window.Efficiency.PRESETS.starter }),
      area: (m2) => U.formatArea(m2, state.units),
      formats: () => ({ units: state.units, precision: state.precision }),
      sheets: () => fetchScript('js/sheets.js'),
      elevations: async (floors, sets) => {
        for (const src of ['js/lot.js', 'js/elevation.js']) await fetchScript(src);
        await window.Loader.file('js/terrain.js');
        const set = Object.assign(floors.slice(), { lot: state.lot || null });
        return window.Elevation.build(set, { sets, roof: state.roof, grade: groundNow(set), front: frontWay(floors), usual: state.wallThickness,
          len: (m) => (m > 0 ? U.formatLength(m, state.units, state.units === 'ft' ? 1 : state.precision) : '0'), name: itemName });
      },
      apply: takeFloors,
      look3d,
      prefs: () => prefs().design || {},
      savePrefs: (design) => savePrefs({ design }),
      modify: (ids, change) => commit(state.elements.map((el) => (ids.includes(el.id) ? change(el) : el))),
      stroke: (ctx2, el, colour, width) => R.strokeElement(ctx2, el, colour, width),
      draw,
      say,
      show: (floorId, at) => {
        if ((state.floor || Fl.GROUND) !== floorId) goFloor(Fl.switchTo(state, floorId, wallHeight()));
        const box = $('assist').getBoundingClientRect(), stageBox = stage.getBoundingClientRect();
        const beside = box.width < stageBox.width * 0.8; // else the panel lies along the bottom
        view.x = (beside ? (stageBox.width - box.width) / 2 : stageBox.width / 2) - at.x * view.scale;
        view.y = (beside ? stageBox.height / 2 : Math.max(60, (box.top - stageBox.top) / 2)) - at.y * view.scale;
        draw();
      },
    });
  };
  $('assist-open').addEventListener('click', () => {
    closePopups();
    if (assist.isOpen()) { assist.close(); return; }
    // on a narrow screen the two panels sit on each other, so the library makes way
    if (stage.clientWidth < 1100) showLibrary(false);
    assist.open();
  });
  /* The site plan is a screen of its own, fetched when first asked for so that starting stays quick. */
  const fetched = new Map();
  const fetchScript = (src) => fetched.get(src) || fetched.set(src, new Promise((done, failed) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = done;
    script.onerror = () => { fetched.delete(src); script.remove(); failed(new Error(src)); };
    document.head.append(script);
  })).get(src);
  const floorsOfPlan = (id) => {
    try {
      const data = JSON.parse(projects.list().items.find((x) => x.id === id).data);
      const plan = readPlan(data);
      return Object.assign(Fl.all({ ...data, ...plan }, data.wallHeight), { roof: plan.roof, grade: plan.grade });
    } catch { return null; }
  };
  const frontWay = (floors) => {
    const ground = floors.find((f) => f.id === Fl.GROUND) || floors[0];
    return window.Site.frontOf(ground.elements, ground.elements.filter((e) => e.type === 'room' && !e.zone).map((e) => M.ring(e))).dir;
  };
  async function openSite() {
    closePopups();
    try {
      await window.Loader.file('js/terrain.js');
      for (const src of ['js/lot.js', 'js/lotview.js']) await fetchScript(src);
    } catch { say('The site plan could not be loaded. Check your connection and try again.'); return; }
    window.LotView.open({
      lot: () => state.lot,
      // setting the house elsewhere moves the house, not the land: terrain pieces keep their place on the property
      save: (lot) => {
        const old = state.lot;
        if (!old || !old.house || !lot || !lot.house) { commit(state.elements, state.layers, { lot }); return; }
        const keep = (elements) => window.Terrain.keepOnLand(elements, old.house, lot.house);
        if ((state.floor || Fl.GROUND) === Fl.GROUND) commit(keep(state.elements), state.layers, { lot });
        else commit(state.elements, state.layers, { lot, floors: state.floors.map((f) => (f.id === Fl.GROUND ? { ...f, elements: keep(f.elements) } : f)) });
      },
      floors: () => floorsNow(),
      usual: () => state.wallThickness,
      // nothing on a site is set out finer than an inch
      len: (m) => (m > 0 ? U.formatLength(m, state.units, state.units === 'ft' ? 1 : state.precision) : '0'),
      feet: () => state.units === 'ft',
      area: (m2) => U.formatArea(m2, state.units),
      parse: (text) => U.parseLength(text, state.units),
      say,
      name: () => projects.current().name,
      designs: () => projects.list().items.filter((x) => x.id !== projects.current().id && x.data).map(({ id, name }) => ({ id, name })),
      design: floorsOfPlan,
      front: (floors = floorsNow()) => frontWay(floors),
    });
  }
  $('site-open').addEventListener('click', openSite);

  /* ---------- the roof ---------- */
  const EAVES = [0, 0.3048, 0.4064, 0.6096];
  function fillRoof() {
    const roof = state.roof;
    $('roof-type').value = roof ? roof.type : '';
    const pitch = roof ? roof.pitch : 6, eave = roof ? roof.overhang : 0.4064;
    const pitches = [...new Set([...window.Roof.PITCHES, pitch])].sort((a, b) => a - b);
    $('roof-pitch').replaceChildren(...pitches.map((v) => new Option(`${v} in 12`, v)));
    $('roof-eave').replaceChildren(...[...new Set([...EAVES, eave])].sort((a, b) => a - b)
      .map((v) => new Option(v ? U.formatLength(v, state.units, state.units === 'ft' ? 1 : state.precision) : 'None', v)));
    $('roof-pitch').value = pitch;
    $('roof-eave').value = eave;
    $('roof-pitch').disabled = !roof || roof.type === 'flat';
    $('roof-eave').disabled = !roof;
    $('roof-colour').value = (roof && roof.colour) || 'weathered';
    $('roof-colour').disabled = !roof;
    $('roof-falls-row').hidden = !roof || roof.type !== 'shed';
    $('roof-falls').value = (roof && roof.falls) || 'bottom';
    $('roof-ridge-row').hidden = !roof || roof.type !== 'gable';
    $('roof-ridge').value = (roof && roof.ridge) || 'auto';
    if (!roof) { $('roof-said').textContent = 'No roof. 3D, elevations and sections stop at the ceilings.'; return; }
    const floors = floorsNow(), got = window.Roof.build(floors, roof, state.wallThickness);
    $('roof-said').textContent = got.faces.length
      ? [`Highest point ${U.formatLength(got.top, state.units, state.units === 'ft' ? 1 : state.precision)} above grade.`, ...got.notes].join(' ')
      : got.notes.join(' ') || 'Draw rooms first and the roof will follow them.';
  }
  $('roof-open').addEventListener('click', () => {
    closePopups();
    $('floors-menu').open = false;
    fillRoof();
    $('roof-dialog').showModal();
  });
  $('roof-dialog').addEventListener('change', () => {
    const roof = window.Roof.clean({ type: $('roof-type').value, pitch: Number($('roof-pitch').value), overhang: Number($('roof-eave').value),
      falls: $('roof-falls').value, ridge: $('roof-ridge').value, colour: $('roof-colour').value });
    commit(state.elements, state.layers, { roof });
    fillRoof();
  });

  /* ---------- the ground around the house ---------- */

  const signedLength = (m) => (Math.abs(m) < 0.0005 ? '0' : `${m < 0 ? '-' : ''}${U.formatLength(Math.abs(m), state.units, state.units === 'ft' ? 2 : state.precision)}`);
  function readSigned(text) {
    const s = String(text).trim();
    if (!s || s === '0') return 0;
    const down = /^[-−]/.test(s), value = U.parseLength(s.replace(/^[-−+]\s*/, ''), state.units);
    return value >= 0 ? (down ? -value : value) : null;
  }
  function fillGrade() {
    const grade = window.Grade.clean(groundNow());
    const sloped = !!(window.Terrain && window.Terrain.land(state.lot)), own = !!window.Grade.clean(state.grade);
    $('grade-follows').hidden = !sloped || own;
    $('grade-follow').hidden = !sloped || !own;
    for (const k of window.Grade.CORNERS) $(`grade-${k}`).value = signedLength(grade ? grade[k] : 0);
    const floors = floorsNow(), levels = Fl.levels(floors);
    gradePoints(grade, floors);
    $('grade-lines').checked = levelLines;
    $('grade-floors').textContent = floors.map((f, i) => `${f.name} at ${signedLength(levels[i])}`).join(', ');
    const flags = window.Grade.check(floors, grade, signedLength);
    $('grade-flags').replaceChildren(...flags.slice(0, 12).map((f) => control('li', { textContent: f.text })));
    const below = floors.findIndex((f, i) => levels[i] < 0);
    $('grade-walkout').hidden = below < 0;
    $('grade-said').textContent = flags.length ? 'To look at:' : 'No door or window disagrees with these levels.';
  }
  const holding = (tag, ...inside) => { const node = document.createElement(tag); node.append(...inside); return node; };
  /* One row for each extra point: its side, how far along it from the left or the top, and the ground there. */
  function gradePoints(grade, floors) {
    const around = window.Grade.box(floors), long = (side) => (around ? (side === 'top' || side === 'bottom' ? around.x1 - around.x0 : around.y1 - around.y0) : 0);
    $('grade-add').hidden = !around || (grade?.points?.length || 0) >= window.Grade.MOST;
    const row = (p, i) => {
      const along = p.side === 'top' || p.side === 'bottom' ? 'From the left' : 'From the top';
      const change = (more) => setGrade({ ...grade, points: grade.points.map((q, j) => (j === i ? { ...q, ...more } : q)) });
      const refuse = () => { say('That is not a length. Try something like -4\' or 1.2 m.'); fillGrade(); };
      const side = holding('select', ...[['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right']]
        .map(([value, text]) => control('option', { value, textContent: text, selected: value === p.side })));
      side.addEventListener('change', () => change({ side: side.value }));
      const from = control('input', { type: 'text', autocomplete: 'off', value: signedLength(p.t * long(p.side)) });
      from.addEventListener('change', () => { const v = readSigned(from.value); if (v === null || !long(p.side)) return refuse(); return change({ t: v / long(p.side) }); });
      const height = control('input', { type: 'text', autocomplete: 'off', value: signedLength(p.z) });
      height.addEventListener('change', () => { const v = readSigned(height.value); if (v === null) return refuse(); return change({ z: v }); });
      const remove = control('button', { type: 'button', textContent: 'Remove' });
      remove.addEventListener('click', () => setGrade({ ...grade, points: grade.points.filter((_, j) => j !== i) }));
      return holding('li', holding('label', 'Side', side), holding('label', along, from), holding('label', 'Ground there', height), remove);
    };
    $('grade-points').replaceChildren(...(grade?.points || []).map(row));
  }
  // a new point starts halfway along the top, at the height the ground already has there, so nothing moves until it is typed
  $('grade-add').addEventListener('click', () => {
    const grade = window.Grade.clean(groundNow()) || { tl: 0, tr: 0, br: 0, bl: 0 }, around = window.Grade.box(floorsNow());
    if (!around) return;
    const z = window.Grade.at(grade, around, { x: (around.x0 + around.x1) / 2, y: around.y0 });
    setGrade({ ...grade, points: [...(grade.points || []), { side: 'top', t: 0.5, z }] });
  });
  function setGrade(next) {
    // on a property with its own levels, what is typed here is set on the house and no longer follows the land
    const own = next && window.Terrain && window.Terrain.land(state.lot);
    commit(state.elements, state.layers, { grade: window.Grade.clean(own ? { ...next, own: true } : next) });
    fillGrade();
  }
  $('grade-open').addEventListener('click', () => {
    closePopups();
    $('floors-menu').open = false;
    fillGrade();
    $('grade-dialog').showModal();
  });
  $('grade-dialog').addEventListener('change', (e) => {
    const key = e.target.id.replace('grade-', '');
    if (!window.Grade.CORNERS.includes(key)) return;
    const value = readSigned(e.target.value);
    if (value === null) { say('That is not a length. Try something like -4\' or 1.2 m.'); fillGrade(); return; }
    setGrade({ ...(window.Grade.clean(groundNow()) || { tl: 0, tr: 0, br: 0, bl: 0 }), [key]: value });
  });
  $('grade-level').addEventListener('click', () => setGrade({ tl: 0, tr: 0, br: 0, bl: 0 }));
  $('grade-follow').addEventListener('click', () => setGrade(null));
  // the back of the plan (its top) dropped to just above the basement floor
  $('grade-walkout').addEventListener('click', () => {
    const floors = floorsNow(), below = Math.min(0, ...Fl.levels(floors));
    const now = window.Grade.clean(groundNow()) || { tl: 0, tr: 0, br: 0, bl: 0 };
    setGrade({ ...now, tl: below + 0.05, tr: below + 0.05, points: (now.points || []).filter((p) => p.side !== 'top') });
  });
  $('warnings-close').addEventListener('click', () => $('warnings').close());

  /* A spreadsheet file. Text that a spreadsheet would read as a formula is quoted off. */
  function csv(rows) {
    const cell = (v) => {
      const text = String(v).replace(/′/g, "'").replace(/″/g, '"');
      return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
    };
    return rows.map((r) => r.map(cell).join(',')).join('\r\n');
  }

  /* The cabinet maker's list, on screen, on paper or as a spreadsheet. */
  function schedule() {
    const rooms = visible().filter((e) => e.type === 'room').map((r, i) => ({ r, name: r.label || `Room ${i + 1}`, ring: M.ring(r) }));
    // an open-plan area names the spot before the room around it does
    rooms.sort((a, b) => !!b.r.zone - !!a.r.zone);
    return window.Schedule.rows(visible(), {
      name: (el) => el.label || el.item || nameOf(el), len: size, measure: heightOf,
      room: (el) => (rooms.find((q) => G.pointInPolygon(el.c, q.ring)) || { name: '' }).name,
    });
  }
  const SCHEDULE_NOTE = 'Finished outside sizes as drawn in the plan. Measure on site before building.';
  function scheduleParts(rows) {
    return rows.length ? [table(window.Schedule.HEADS, rows), control('p', { textContent: SCHEDULE_NOTE })]
      : [control('p', { textContent: 'No cabinets or islands yet. Add them from the Library.' })];
  }
  $('opt-schedule').addEventListener('click', () => {
    closePopups();
    $('menu').open = false;
    const rows = schedule();
    $('schedule-body').replaceChildren(...scheduleParts(rows));
    $('schedule-print').disabled = $('schedule-save').disabled = !rows.length;
    $('schedule').showModal();
  });
  $('schedule-close').addEventListener('click', () => $('schedule').close());
  $('schedule-print').addEventListener('click', () => {
    $('print-sheet').replaceChildren(control('h1', { textContent: 'Cabinet and island sizes' }), ...scheduleParts(schedule()));
    $('schedule').close();
    document.body.classList.add('printing-sheet');
    window.print();
  });
  window.addEventListener('afterprint', () => { document.body.classList.remove('printing-sheet'); });
  $('schedule-save').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob(['\ufeff', csv([window.Schedule.HEADS, ...schedule(), [], [SCHEDULE_NOTE]])], { type: 'text/csv' }));
    download('cabinet-sizes.csv', url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('opt-list').addEventListener('click', () => {
    showList();
    if (window.Takeoff) return;
    // the outside of the house joins the list when it arrives; without a connection the list stands as it is
    (async () => { for (const src of ['js/lot.js', 'js/takeoff.js']) await fetchScript(src); })()
      .then(() => { if ($('list').open) { $('list').close(); showList(); } }, () => {});
  });
  $('list-all').addEventListener('change', () => { $('list').close(); showList(); });
  $('list-close').addEventListener('click', () => $('list').close());
  $('list-save').addEventListener('click', () => {
    const rows = [...listSections().flatMap(([title, heads, body]) => [[title], heads, ...body, []]), [MATERIAL_NOTE]];
    const url = URL.createObjectURL(new Blob(['\ufeff', csv(rows)], { type: 'text/csv' }));
    download('floor-plan-list.csv', url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('list-print').addEventListener('click', () => {
    $('print-sheet').replaceChildren(control('h1', { textContent: 'Materials and items' }), ...listParts());
    $('list').close();
    document.body.classList.add('printing-sheet');
    window.print();
  });

  $('clear').addEventListener('click', () => {
    $('menu').open = false;
    closePopups();
    word = [];
    held = [];
    if (!Fl.everything(state).length) return;
    selected.clear();
    const fresh = M.newLayer('Plan');
    state.active = fresh.id;
    commit([], [fresh], { floors: [], floor: Fl.GROUND });
    say('Page cleared. Press Undo to get it back.');
  });

  $('forget').addEventListener('click', () => {
    if (!confirm('Forget every answer you have given, and everything learned from your writing? This cannot be undone.')) return;
    $('account-advanced').open = false;
    memory = [];
    writing = [];
    localStorage.removeItem(WRITING);
    save();
    say('Forgotten. I will ask again when unsure.');
  });

  function showKeyState() {
    const saved = !!window.AI.getKey();
    $('opt-ai').checked = window.AI.isOn();
    $('ai-status').textContent = (!window.AI.isOn() ? 'External AI is off. Nothing is sent to DeepSeek.'
      : !saved && !window.AI.shared() ? 'Sign in to use the shared service, or save your own key.'
      : !window.AI.consented() ? 'External AI is on. You will be asked before anything is first sent.'
        : saved ? 'External AI is on, using your key.'
          : window.AI.shared() ? 'External AI is on, using the shared service.' : 'Sign in to use the shared service, or save your own key.');
    $('ai-remove').hidden = !saved;
  }
  async function switchAI(on) {
    window.AI.setOn(on);
    if (on && !await window.AI.permit()) window.AI.setOn(false);
    showKeyState();
  }
  $('opt-ai').addEventListener('change', (e) => switchAI(e.target.checked));
  $('ai-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = $('ai-key').value.trim();
    if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(value)) {
      $('ai-status').textContent = 'That does not look like a DeepSeek key. They start with sk-.';
      return;
    }
    try { window.AI.setKey(value); } catch { $('ai-status').textContent = 'This browser would not store the key.'; return; }
    $('ai-key').value = '';
    switchAI(true); // saving a key is asking to use it
  });
  $('ai-remove').addEventListener('click', (e) => {
    e.stopPropagation(); // the button hides itself, which must not read as a click outside the menu
    window.AI.setKey('');
    showKeyState();
  });
  showKeyState();

  function download(name, href) {
    const a = document.createElement('a');
    a.download = name;
    a.href = href;
    a.click();
  }

  /* ---------- export ---------- */

  const PAPERS = { letter: [612, 792], legal: [612, 1008], tabloid: [792, 1224], a4: [595.28, 841.89], a3: [841.89, 1190.55] };
  const SCALES = {
    ft: [['1/2″ = 1′-0″', 24], ['1/4″ = 1′-0″', 48], ['3/16″ = 1′-0″', 64], ['1/8″ = 1′-0″', 96]],
    m: [['1:20', 20], ['1:50', 50], ['1:100', 100], ['1:200', 200]],
  };
  const POINTS_PER_METRE = 72 / 0.0254;
  const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml',
    dxf: 'application/dxf', csv: 'text/csv', json: 'application/json' };

  const fileName = (ending) => `${projects.current().name.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') || 'floor-plan'}.${ending}`;
  const planBounds = (pad) => {
    const b = G.bbox(visible().flatMap(M.outline));
    return { minX: b.minX - pad, minY: b.minY - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
  };

  const ruler = document.createElement('canvas').getContext('2d');
  const measureWords = (text, size, bold) => {
    ruler.font = `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`;
    return ruler.measureText(text).width;
  };

  /* The plan drawn at `scale` screen units per metre, as shapes rather than pixels. */
  function record(box, scale, grid) {
    const width = box.w * scale, height = box.h * scale;
    const take = window.Export.recorder(width, height, measureWords);
    window.Render.drawScene(take, state, { x: -box.minX * scale, y: -box.minY * scale, scale, dpr: 1 }, width, height, { grid });
    return { shapes: take.shapes, width, height };
  }

  /* An imported picture as JPEG bytes, which a PDF can hold as they are. */
  function jpegOf(picture) {
    let url = picture.src;
    if (!url.startsWith('data:image/jpeg')) {
      const out = document.createElement('canvas');
      out.width = picture.naturalWidth;
      out.height = picture.naturalHeight;
      out.getContext('2d').drawImage(picture, 0, 0);
      url = out.toDataURL('image/jpeg', 0.9);
    }
    return { data: atob(url.slice(url.indexOf(',') + 1)), w: picture.naturalWidth, h: picture.naturalHeight };
  }

  function makePdf(grid) {
    const box = planBounds(0.6);
    const [short, long] = PAPERS[$('export-paper').value];
    const ratio = Number($('export-scale').value) || 0;
    const margin = 36, foot = 28;
    // whichever way round the paper fits the plan better
    const ways = [[short, long], [long, short]].map(([width, height]) => ({ width, height,
      fits: Math.min((width - margin * 2) / box.w, (height - margin * 2 - foot) / box.h) }));
    const page = ways[0].fits >= ways[1].fits ? ways[0] : ways[1];
    const perMetre = ratio ? POINTS_PER_METRE / ratio : page.fits;
    if (perMetre > page.fits + 1e-6) throw new Error('It does not fit at that scale. Choose bigger paper or a smaller scale.');
    // drawn larger and shrunk, so lines and lettering print at a comfortable size
    const SHRINK = 1.6;
    const take = record(box, perMetre * SHRINK, grid);
    // printed on white paper: the screen's off-white would put a tinted box behind the plan
    const paper = window.Export.color('#fbfbf8');
    for (const s of take.shapes) if (s.color && s.color.every((v, i) => Math.abs(v - paper[i]) < 0.002)) s.color = [1, 1, 1];
    const place = [1 / SHRINK, 0, 0, 1 / SHRINK, (page.width - box.w * perMetre) / 2, margin + (page.height - margin * 2 - foot - box.h * perMetre) / 2];
    const named = ratio && SCALES[state.units].find(([, r]) => r === ratio)[0];
    const notes = [
      { text: projects.current().name, x: margin, y: page.height - margin, size: 11 },
      { text: named ? `Scale ${named}. Print at 100% (actual size).` : 'Fitted to the page. Not to scale.', x: margin, y: page.height - margin + 13 },
    ];
    return window.Export.pdf(take.shapes, { width: page.width, height: page.height, place, jpeg: jpegOf, notes });
  }

  /* Walls as their two faces, broken where doors and windows are; furniture,
     doors and windows as blocks, so each stays one object in a CAD program. */
  function makeDxf() {
    const E2 = window.Export, Paint = window.Render;
    const usual = state.wallThickness;
    const shown = visible();
    const openings = shown.filter((e) => ['door', 'sliding', 'opening', 'window'].includes(e.type));
    const entities = [], blocks = [], made = new Map();
    const p = (q) => [q.x, q.y];

    const face = (a, b, thickness) => {
      const span = G.dist(a, b);
      if (span < 1e-6) return;
      const u = G.unit(G.sub(b, a));
      const gaps = openings.flatMap((o) => {
        const middle = G.mid(o.a, o.b), hit = G.projectOnSegment(middle, a, b);
        const along = Math.abs(G.dot(u, G.unit(G.sub(o.b, o.a))));
        if (hit.distance > thickness / 2 + 0.08 || along < 0.95) return [];
        const at = [o.a, o.b].map((q) => G.dot(G.sub(q, a), u)).sort((x, y) => x - y);
        return [at];
      }).sort((x, y) => x[0] - y[0]);
      let from = 0;
      const piece = (x, y) => { if (y - x > 0.005) entities.push({ layer: 'A-WALL', line: [p(G.add(a, G.mul(u, x))), p(G.add(a, G.mul(u, y)))] }); };
      for (const [x, y] of gaps) { piece(from, Math.min(x, span)); from = Math.max(from, y); }
      piece(from, span);
    };
    const around = (points, thickness) => points.forEach((q, i) => face(q, points[(i + 1) % points.length], thickness));
    for (const el of shown) {
      if (el.type === 'room') {
        const f = W.faces(M.ring(el), usual);
        around(W.ring(f.outer), usual);
        around(W.ring(f.inner), usual);
      } else if (el.type === 'wall' || el.type === 'curve') {
        const line = M.outline(el), half = (el.thick || usual) / 2;
        for (let i = 1; i < line.length; i++) {
          const u = G.unit(G.sub(line[i], line[i - 1])), n = { x: -u.y * half, y: u.x * half };
          face(G.add(line[i - 1], n), G.add(line[i], n), half * 2);
          face(G.sub(line[i - 1], n), G.sub(line[i], n), half * 2);
        }
      }
    }

    // what the renderer draws, as CAD entities; filled backgrounds are left out
    const LINE = 0.01;
    const turn = (m) => (-Math.atan2(m[1], m[0]) * 180) / Math.PI;
    const asEntities = (shapes, layer, back) => shapes.flatMap((s) => {
      if (s.kind === 'text') {
        if (s.outline) return [];
        return [{ layer, text: s.text, at: back([s.m[4], s.m[5]]), height: (s.size * Math.hypot(s.m[0], s.m[1]) * 0.72) / back.scale, angle: turn(s.m) }];
      }
      const dark = s.kind === 'fill' && s.color[0] + s.color[1] + s.color[2] < 0.6;
      if (s.kind !== 'stroke' && !dark) return [];
      return E2.polylines(s.segments).map((run) => (run.points.length === 2 && !run.closed
        ? { layer, line: run.points.map(back) }
        : { layer, run: { points: run.points.map(back), closed: run.closed } }));
    });
    // draw at 100 units per metre, then turn the result back into metres
    const SCALE = 100;
    const drawn = (paint) => {
      const take = E2.recorder(1000, 1000, measureWords);
      take.scale(SCALE, SCALE);
      take.strokeStyle = '#1c2326';
      paint(take);
      const back = ([x, y]) => [x / SCALE, y / SCALE];
      back.scale = SCALE;
      return { shapes: take.shapes, back };
    };
    const block = (name, key, layer, paint) => {
      if (!made.has(key)) {
        const { shapes, back } = drawn(paint);
        const id = `${E2.dxfName(name)}_${blocks.length + 1}`;
        blocks.push({ name: id, entities: asEntities(shapes, '0', back) });
        made.set(key, id);
      }
      return made.get(key);
    };

    for (const el of shown) {
      if (M.BOXED.includes(el.type)) {
        const still = { ...el, c: { x: 0, y: 0 }, angle: 0, flip: false };
        const key = JSON.stringify([el.type, el.style || '', el.w.toFixed(3), el.h.toFixed(3), !!el.round, el.lines || 0]);
        entities.push({ layer: 'A-FURN', insert: block(nameOf(el), key, 'A-FURN', (c) => Paint.drawSymbol(c, still, LINE)),
          at: p(el.c), angle: (-el.angle * 180) / Math.PI, mirrored: !!el.flip });
      } else if (openings.includes(el)) {
        const middle = G.mid(el.a, el.b), width = G.dist(el.a, el.b);
        const thickness = W.thicknessAt(state.elements, middle, usual);
        const still = { ...el, a: { x: -width / 2, y: 0 }, b: { x: width / 2, y: 0 } };
        const key = JSON.stringify([el.type, el.style || '', width.toFixed(3), el.side || 1, thickness.toFixed(3), M.doorOpen(el)]);
        const layer = el.type === 'window' ? 'A-GLAZ' : 'A-DOOR';
        entities.push({ layer, insert: block((L.match(el) || {}).name || el.type, key, layer, (c) => Paint.drawOpening(c, still, LINE, thickness)),
          at: p(middle), angle: (-Math.atan2(el.b.y - el.a.y, el.b.x - el.a.x) * 180) / Math.PI });
      } else if (el.type === 'ink' || el.type === 'sketch') {
        if (el.pts.length > 1 && !M.hiddenNotes(state.elements, state.show).has(el.id)) entities.push({ layer: 'A-SKCH', run: { points: el.pts.map(p), closed: false } });
      }
    }

    // sizes, names and measurements, as drawn on the plan
    const notes = drawn((c) => {
      Paint.annotate(c, state, { x: 0, y: 0, scale: SCALE, dpr: 1 }, shown);
    });
    entities.push(...asEntities(notes.shapes, 'A-ANNO', notes.back));

    return E2.dxf({
      unit: state.units === 'ft' ? 1 / 0.0254 : 1000,
      layers: [['A-WALL', 7], ['A-DOOR', 3], ['A-GLAZ', 5], ['A-FURN', 8], ['A-ANNO', 2], ['A-SKCH', 4]],
      blocks,
      entities,
    });
  }

  function listCsv() {
    return `\ufeff${csv([ROOM_HEADS, ...roomList().map((r) => [r.name, r.w, r.h, area(r.m2)]), [], ITEM_HEADS, ...inventory()])}`;
  }

  /* The chosen file, made on this device. */
  function makeFile() {
    const kind = $('export-format').value, grid = $('export-grid').checked;
    if (kind !== 'json' && !visible().length) throw new Error('Draw something first.');
    let body;
    if (kind === 'json') body = JSON.stringify(stored());
    else if (kind === 'csv') body = listCsv();
    else if (kind === 'pdf') body = makePdf(grid);
    else if (kind === 'dxf') body = makeDxf();
    else if (kind === 'svg') {
      const take = record(planBounds(1), 100, grid);
      body = window.Export.svg(take.shapes, take.width, take.height);
    } else {
      // text sits in screen pixels, so pad generously around the geometry
      const box = planBounds(1);
      const scale = Math.min(100, 3000 / box.w, 3000 / box.h);
      const width = Math.ceil(box.w * scale), height = Math.ceil(box.h * scale);
      const out = document.createElement('canvas');
      out.width = width * 2;
      out.height = height * 2;
      const picture = { x: -box.minX * scale, y: -box.minY * scale, scale, dpr: 2 };
      R.drawScene(out.getContext('2d'), state, picture, width, height, { grid });
      if (state.rulers && grid) R.drawRulers(out.getContext('2d'), state, picture, width, height);
      const url = out.toDataURL(MIME[kind], 0.92);
      body = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    }
    return new File([body], fileName(kind), { type: MIME[kind] });
  }

  const canShare = () => !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'plan.pdf', { type: 'application/pdf' })] }));

  function refreshExport() {
    const kind = $('export-format').value;
    $('export-paper-row').hidden = kind !== 'pdf';
    $('export-scale-row').hidden = kind !== 'pdf';
    $('export-grid-row').hidden = !['pdf', 'png', 'jpg', 'svg'].includes(kind);
    $('export-note').textContent = kind === 'dxf' ? `Drawn in ${state.units === 'ft' ? 'inches' : 'millimetres'}, with walls, doors, windows, furniture and notes on their own layers.`
      : kind === 'svg' ? 'Opens in Illustrator, Figma, Affinity or Inkscape, with each item as its own group.' : '';
  }

  $('opt-export').addEventListener('click', () => {
    $('menu').open = false;
    closePopups();
    const chosen = $('export-scale').value;
    $('export-scale').replaceChildren(new Option('Fit to the page', ''), ...SCALES[state.units].map(([name, ratio]) => new Option(name, ratio)));
    $('export-scale').value = chosen;
    if ($('export-scale').selectedIndex < 0) $('export-scale').value = '';
    if (state.units === 'm' && !$('export').dataset.seen) $('export-paper').value = 'a4';
    $('export').dataset.seen = 'yes';
    $('export-share').hidden = !canShare();
    $('export-mail').hidden = !(account.signedIn() && sync.mail);
    refreshExport();
    $('export').showModal();
  });
  $('export-format').addEventListener('change', refreshExport);
  $('export-paper').addEventListener('change', refreshExport);
  $('export-scale').addEventListener('change', refreshExport);
  $('export-close').addEventListener('click', () => $('export').close());

  const explain = (error) => { $('export-note').textContent = error.message || 'That file could not be made.'; };
  $('export-save').addEventListener('click', () => {
    try {
      const file = makeFile();
      const url = URL.createObjectURL(file);
      download(file.name, url);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('export').close();
    } catch (error) { explain(error); }
  });
  $('export-share').addEventListener('click', async () => {
    try {
      await navigator.share({ files: [makeFile()] });
      $('export').close();
    } catch (error) {
      if (error.name !== 'AbortError') explain(error); // closing the share sheet is not a fault
    }
  });

  $('export-mail').addEventListener('click', async () => {
    const button = $('export-mail');
    try {
      const file = makeFile();
      if (file.size > 5e6) throw new Error('That file is too big to email. Use Download.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let text = '';
      for (let i = 0; i < bytes.length; i += 30000) text += String.fromCharCode(...bytes.subarray(i, i + 30000));
      button.disabled = true;
      const res = await account.request('POST', '/auth/email/send', { name: projects.current().name, filename: file.name, type: file.type, content: btoa(text) });
      $('export-note').textContent = res.status === 200 ? 'Sent to your email address.' : (res.error || 'The email could not be sent.');
    } catch (error) { explain(error); } finally { button.disabled = false; }
  });

  $('save-file').addEventListener('click', () => {
    $('menu').open = false;
    noteCopied();
    const url = URL.createObjectURL(new Blob([JSON.stringify(stored())], { type: 'application/json' }));
    download('floor-plan.json', url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('open-file').addEventListener('click', () => { $('menu').open = false; $('file').click(); });
  $('file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    openPlanFile(file);
  });

  async function openPlanFile(file) {
    try {
      if (file.size > 3e7) throw new Error('too large');
      const data = JSON.parse(await file.text());
      const every = window.Backup.unpack(data);
      if (every) { addSets(data); addProjects(every); return; }
      const plan = readPlan(data);
      if (!plan.elements.length && data.elements.length) throw new Error('nothing readable');
      closePopups();
      selected.clear();
      Object.assign(state.images, plan.images);
      state.active = plan.active;
      commit(plan.elements, plan.layers, { floors: plan.floors, floor: plan.floor, wallHeight: data.wallHeight || state.wallHeight, design: plan.design, lot: plan.lot, roof: plan.roof, grade: plan.grade });
      $('backups').close();
      fit();
    } catch {
      say('That file is not a floor plan saved by this app.');
    }
  }

  document.addEventListener('pointerdown', (e) => {
    if ($('ai-consent').contains(e.target)) return; // answering must not close what is behind
    for (const id of ['menu', 'layers-menu', 'floors-menu']) if (!$(id).contains(e.target)) $(id).open = false;
  });

  /* ---------- layers ---------- */

  function setLayer(id, change) {
    state.layers = state.layers.map((l) => (l.id === id ? { ...l, ...change } : l));
    for (const el of state.elements) if (el.layer === id && (change.locked || change.visible === false)) selected.delete(el.id);
    save();
    refreshInspector();
    draw();
  }

  function control(tag, props) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key.startsWith('aria-')) node.setAttribute(key, value);
      else node[key] = value;
    }
    return node;
  }

  function renderLayers() {
    const rows = state.layers.map((layer, i) => {
      const row = control('li', { className: layer.id === state.active ? 'layer active' : 'layer' });
      const pick = control('input', { type: 'radio', name: 'layer', checked: layer.id === state.active, 'aria-label': `Draw on ${layer.name}` });
      pick.addEventListener('change', () => { state.active = layer.id; save(); renderLayers(); });
      const name = control('input', { type: 'text', value: layer.name, maxLength: 40, 'aria-label': 'Layer name' });
      name.addEventListener('change', () => { setLayer(layer.id, { name: name.value.trim() || layer.name }); renderLayers(); });
      const toggle = (key, text, on) => {
        const label = control('label', { className: 'tick' });
        const box = control('input', { type: 'checkbox', checked: on });
        box.addEventListener('change', () => setLayer(layer.id, { [key]: box.checked }));
        label.append(box, text);
        return label;
      };
      const fade = control('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: layer.opacity, 'aria-label': `${layer.name} opacity` });
      fade.addEventListener('input', () => setLayer(layer.id, { opacity: Number(fade.value) }));
      const button = (text, enabled, run) => {
        const b = control('button', { type: 'button', textContent: text, disabled: !enabled });
        b.addEventListener('click', run);
        return b;
      };
      const move = (by) => {
        const layers = state.layers.slice();
        [layers[i], layers[i + by]] = [layers[i + by], layers[i]];
        commit(state.elements, layers);
      };
      const remove = () => {
        selected.clear();
        commit(state.elements.filter((e) => e.layer !== layer.id), state.layers.filter((l) => l.id !== layer.id));
        say(`Removed "${layer.name}". Undo brings it back.`);
      };
      row.append(pick, name, toggle('visible', 'Show', layer.visible), toggle('locked', 'Lock', layer.locked), fade,
        button('Up', i < state.layers.length - 1, () => move(1)), button('Down', i > 0, () => move(-1)),
        button('Delete', state.layers.length > 1, remove));
      return row;
    });
    $('layer-list').replaceChildren(...rows.reverse()); // top layer first
  }

  $('layer-add').addEventListener('click', () => {
    const layer = M.newLayer(`Trace ${state.layers.length}`);
    state.active = layer.id;
    commit(state.elements, [...state.layers, layer]);
  });

  /* ---------- import: pictures, PDF, DXF and saved plans ---------- */

  const ROOM_FOR = 4.5e6; // characters of storage one project may use

  function chooseImport() {
    $('menu').open = false;
    $('layers-menu').open = false;
    $('import-file').click();
  }
  $('opt-import').addEventListener('click', chooseImport);
  $('image-add').addEventListener('click', chooseImport);
  $('import-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const ending = file.name.toLowerCase().split('.').pop();
    closePopups();
    $('layers-menu').open = false;
    if (ending === 'json') openPlanFile(file);
    else if (ending === 'dxf') importDxf(file);
    else if (ending === 'pdf' || file.type === 'application/pdf') importPdf(file);
    else if (ending === 'dwg') say('DWG files cannot be read yet. Ask for the drawing as DXF or PDF.');
    else importPicture(file);
  });

  /* Put a picture under the plan, to trace over. Returns whether there was room. */
  function addUnderlay(picture, width, height, longest) {
    // shrink so it fits in browser storage
    const shrink = Math.min(1, longest / Math.max(width, height));
    const out = document.createElement('canvas');
    out.width = Math.round(width * shrink);
    out.height = Math.round(height * shrink);
    const paintOn = out.getContext('2d');
    paintOn.fillStyle = '#ffffff';
    paintOn.fillRect(0, 0, out.width, out.height);
    paintOn.drawImage(picture, 0, 0, out.width, out.height);
    const data = out.toDataURL('image/jpeg', 0.85);
    if (JSON.stringify(stored()).length + data.length > ROOM_FOR) {
      say('There is no room for another picture in this project. Delete one, or start a new project.');
      return false;
    }
    const src = M.uid();
    state.images[src] = data;
    const w = (stage.clientWidth * 0.6) / view.scale;
    const layer = M.newLayer('Underlay', { locked: true, opacity: 0.6 });
    const image = { id: M.uid(), type: 'image', label: '', layer: layer.id, src, w, h: (w * out.height) / out.width,
      angle: 0, c: toWorld({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 }) };
    commit([...state.elements, image], [layer, ...state.layers]);
    return true;
  }

  async function importPicture(file) {
    try {
      const picture = await createImageBitmap(file);
      if (addUnderlay(picture, picture.width, picture.height, 1600)) say('Picture added underneath. Use Set scale of import under Layers to size it.');
    } catch {
      say('That file could not be read. Choose a picture, PDF, DXF or saved plan.');
    }
  }

  const askPage = (count) => new Promise((resolve) => {
    const dialog = $('pages');
    $('pages-text').textContent = `This PDF has ${count} pages. Page number`;
    $('pages-number').value = 1;
    const done = () => {
      dialog.removeEventListener('close', done);
      resolve(dialog.returnValue === 'ok' ? Math.min(count, Math.max(1, Math.round(Number($('pages-number').value)) || 1)) : 0);
    };
    dialog.returnValue = '';
    dialog.addEventListener('close', done);
    dialog.showModal();
  });
  $('pages-form').addEventListener('submit', (e) => { e.preventDefault(); $('pages').close('ok'); });
  $('pages-cancel').addEventListener('click', () => $('pages').close(''));

  async function importPdf(file) {
    const at = (path) => new URL(`vendor/pdfjs/${path}`, document.baseURI).href;
    let task;
    try {
      if (file.size > 5e7) { say('That PDF is too large. Send just the page you need.'); return; }
      say('Reading the PDF…');
      const pdf = await import(at('pdf.min.mjs'));
      pdf.GlobalWorkerOptions.workerSrc = at('pdf.worker.min.mjs');
      // plain JavaScript decoders, as the page's security rules do not allow WebAssembly
      task = pdf.getDocument({ data: await file.arrayBuffer(), useWasm: false, wasmUrl: at('wasm/'), standardFontDataUrl: at('standard_fonts/') });
      const doc = await task.promise;
      const number = doc.numPages > 1 ? await askPage(doc.numPages) : 1;
      if (!number) return;
      const page = await doc.getPage(Math.max(1, Math.min(doc.numPages, number)));
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 2200 / Math.max(natural.width, natural.height) });
      const out = document.createElement('canvas');
      out.width = Math.round(viewport.width);
      out.height = Math.round(viewport.height);
      await page.render({ canvas: out, viewport, background: '#ffffff' }).promise;
      if (addUnderlay(out, out.width, out.height, 2200)) say('PDF page added underneath. Use Set scale of import under Layers to size it.');
    } catch (error) {
      say(error && error.name === 'PasswordException' ? 'That PDF is locked with a password.' : 'That PDF could not be read.');
    } finally {
      if (task) task.destroy();
    }
  }

  async function importDxf(file) {
    try {
      if (file.size > 2e7) throw new Error('That DXF is too large. Delete what you do not need in it and save it again.');
      await fetchScript('js/dxfread.js').catch(() => { throw new Error('The DXF reader could not be loaded. Check your connection and try again.'); });
      const drawing = window.DxfRead.parse(await file.text());
      if (!drawing.paths.length) throw new Error('There are no lines in that DXF that can be read.');
      const unit = window.DxfRead.unitOf(drawing, state.units === 'ft');
      const box = G.bbox(drawing.paths.flatMap((p) => p.pts.map(([x, y]) => ({ x: x * unit.metres, y: y * unit.metres }))));
      const middle = toWorld({ x: stage.clientWidth / 2, y: stage.clientHeight / 2 });
      const round = (n) => Math.round(n * 1000) / 1000;
      const move = ([x, y]) => ({ x: round(x * unit.metres - box.cx + middle.x), y: round(y * unit.metres - box.cy + middle.y) });
      const layer = M.newLayer(file.name.replace(/\.dxf$/i, '').slice(0, 40) || 'DXF');
      const base = () => ({ id: M.uid(), label: '', layer: layer.id, imported: true });
      const added = drawing.paths.map((p) => ({ ...base(), type: 'sketch', pts: p.pts.map(move) }))
        .concat(drawing.texts.map((t) => ({ ...base(), type: 'text', p: move(t.at), text: t.text })));
      if (JSON.stringify(stored()).length + JSON.stringify(added).length > ROOM_FOR) {
        throw new Error('That drawing has too much in it to keep here. Delete what you do not need and save it again.');
      }
      selected.clear();
      commit([...state.elements, ...added], [layer, ...state.layers]); // underneath what you draw
      fit();
      const size = `${R.formatLength(box.w, state.units, state.precision)} by ${R.formatLength(box.h, state.units, state.precision)}`;
      say(`${unit.guessed ? 'The file does not say its units, so check the scale: it' : 'It'} came in ${size}.${drawing.cut ? ' Only part of it fitted.' : ''}`);
    } catch (error) {
      say(error.message || 'That DXF could not be read.');
    }
  }

  let measured = null;
  $('image-scale').addEventListener('click', () => {
    $('layers-menu').open = false;
    if (!visible().some((el) => el.type === 'image' || el.imported)) { say('Import a picture, PDF or DXF first.'); return; }
    closePopups();
    setTool('scale');
  });

  function openScale(from, to) {
    measured = { from, to };
    $('scale-unit').textContent = state.units === 'ft' ? 'feet and inches' : 'metres';
    $('scale-value').value = '';
    $('scale-form').hidden = false;
    place($('scale-form'), G.mid(from, to));
    $('scale-value').focus();
  }

  $('scale-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const real = U.parseLength($('scale-value').value, state.units);
    if (!(real > 0.05 && real < 1000)) { say('Enter the real length of the line you drew.'); return; }
    const { from, to } = measured;
    const images = visible().filter((el) => el.type === 'image');
    const middle = G.mid(from, to);
    const lines = visible().filter((el) => el.imported && el.type === 'sketch');
    const target = M.imageAt(images, middle) || (lines.length ? null : images[images.length - 1]);
    const k = real / G.dist(from, to);
    setTool('select');
    canvas.focus(); // otherwise shortcuts go to the hidden length box
    if (!target && lines.length) { // the whole imported drawing nearest the measured line
      const near = (el) => M.distanceToEdges(middle, el.pts, false);
      const layer = lines.reduce((best, el) => (near(el) < near(best) ? el : best)).layer;
      const scaled = (p) => G.add(from, G.mul(G.sub(p, from), k));
      commit(state.elements.map((el) => (!el.imported || el.layer !== layer ? el
        : el.type === 'text' ? { ...el, p: scaled(el.p) } : { ...el, pts: el.pts.map(scaled) })));
      say('Drawing scaled. Tracing over it now gives real sizes.');
    } else if (target) {
      replaceElement(target.id, { ...target, w: target.w * k, h: target.h * k, c: G.add(from, G.mul(G.sub(target.c, from), k)) });
      say('Image scaled. Tracing over it now gives real sizes.');
    }
  });
  $('scale-cancel').addEventListener('click', () => { setTool('select'); canvas.focus(); });

  /* ---------- brushes ---------- */

  function showBrush() {
    document.querySelectorAll('[data-brush]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.brush === brush.type)));
    document.querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === brush.color)));
  }
  document.querySelectorAll('[data-brush]').forEach((b) => b.addEventListener('click', () => {
    brush.type = b.dataset.brush;
    // dark ink would blot out the plan when highlighting
    if (brush.type === 'highlighter' && brush.color === '#1c2326') brush.color = '#f2c200';
    showBrush();
  }));
  document.querySelectorAll('[data-color]').forEach((b) => {
    b.style.background = b.dataset.color;
    b.addEventListener('click', () => { brush.color = b.dataset.color; showBrush(); });
  });
  $('brush-size').addEventListener('input', (e) => { brush.size = Number(e.target.value); });
  showBrush();
  R.setPictureListener(draw);

  /* ---------- start ---------- */

  for (const [value, name] of Object.entries(M.TYPE_NAMES)) {
    if (!['text', 'curve', 'sketch', 'ink', 'image', 'measure'].includes(value)) $('sel-type').add(new Option(name, value));
  }
  for (const value of ['curve', 'sketch']) {
    const option = new Option(M.TYPE_NAMES[value], value);
    option.disabled = true;
    $('sel-type').add(option);
  }

  /* ---------- projects, scale and grid ---------- */

  let setupMode = 'new'; // 'first' fills in the only project, 'edit' changes it, 'new' adds one

  function fillChoices(units, square, precision) {
    const options = (list, chosenValue, fallback) => {
      const near = list.find(([, v]) => Math.abs(v - chosenValue) < 1e-6);
      return list.map(([text, v]) => new Option(text, v, false, v === (near ? near[1] : fallback)));
    };
    $('setup-square').replaceChildren(...options(U.SQUARES[units], square, units === 'ft' ? U.FOOT : 0.5));
    $('setup-precision').replaceChildren(...options(U.PRECISION[units], precision, units === 'ft' ? 16 : 2));
    const thick = units === state.units && setupMode !== 'first' ? state.wallThickness : U.usualThickness(units);
    $('setup-thick').value = U.formatThickness(thick, units);
  }

  function openSetup(mode) {
    setupMode = mode;
    closePopups();
    $('projects').close();
    const keep = mode !== 'new';
    $('setup-title').textContent = mode === 'edit' ? 'Scale, grid and walls' : 'New project';
    $('setup-name').value = mode === 'edit' ? projects.current().name : mode === 'first' ? 'My plan' : `Plan ${projects.list().items.length + 1}`;
    $('setup-units').value = mode === 'first' ? 'ft' : state.units;
    fillChoices($('setup-units').value, mode === 'first' ? U.FOOT : state.grid, mode === 'first' ? 16 : state.precision);
    $('setup-snap').value = keep ? state.snapTo : 'square';
    $('setup-rulers').checked = mode === 'edit' ? state.rulers : true;
    $('setup-cancel').hidden = mode === 'first';
    $('setup-ok').textContent = mode === 'edit' ? 'Save' : 'Start drawing';
    $('setup').showModal();
  }

  const chosenSettings = () => {
    const units = $('setup-units').value, grid = Number($('setup-square').value), precision = Number($('setup-precision').value);
    const snapTo = $('setup-snap').value;
    const typed = U.parseThickness($('setup-thick').value, units);
    const wallThickness = typed >= 0.01 && typed <= 1.5 ? typed : U.usualThickness(units);
    return { wallThickness, units, grid, precision, snapTo, snap: U.snapStep(units, grid, snapTo, precision), rulers: $('setup-rulers').checked };
  };

  $('setup-units').addEventListener('change', (e) => fillChoices(e.target.value));
  $('setup-cancel').addEventListener('click', () => $('setup').close());
  $('setup').addEventListener('cancel', (e) => { if (setupMode === 'first') e.preventDefault(); });
  $('setup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const settings = chosenSettings(), name = $('setup-name').value;
    if (setupMode === 'new') {
      const layer = M.newLayer('Plan');
      switchProject(null, name, JSON.stringify({ ...state, ...settings, elements: [], floors: [], floor: Fl.GROUND, layers: [layer], active: layer.id, images: {}, lot: null, roof: null, grade: null }));
      return;
    }
    Object.assign(state, settings);
    projects.rename(name);
    $('setup').close();
    if (!state.elements.length) { view.scale = homeScale(); zoomAt({ x: 0, y: 0 }, 1); }
    showProject();
    changed();
  });

  function switchProject(id, name, fresh) {
    save();
    try {
      const leaving = projects.current();
      // the untouched blank plan a new device starts with is not worth keeping beside real ones
      const spare = id && !Fl.everything(state).length && leaving.name === 'My plan' && !account.meta().map[leaving.id];
      projects.open(id, name, fresh);
      if (spare) projects.remove(leaving.id);
    } catch {
      say('There is no room left to keep another project. Delete one, or use Save file first.');
      return;
    }
    switching = true;
    location.reload();
  }

  function showProject() {
    $('project-name').textContent = projects.current().name;
    stage.classList.toggle('ruled', state.rulers);
    showSharedNote();
  }

  const manage = window.Manage.create({
    $, control, say, projects, account: { meta: () => account.meta(), saveMeta: (m) => account.saveMeta(m), signedIn: () => account.signedIn(), request: (...a) => account.request(...a) },
    backups: { list: () => backups.list(), plan: (v) => backups.plan(v) },
    currentData: () => JSON.stringify(stored()),
    open: (id) => switchProject(id),
    openShared,
    sync: () => { showProject(); return syncNow(); },
    online: () => sync.remote,
    sharedList: () => sync.shared,
    revOf: (id) => { const found = (sync.remote || []).find((p) => p.id === id); return found ? found.rev : 0; },
    renamed: () => showProject(),
    addPlan: (name, plan) => { projects.add(name, JSON.stringify({ ...plan, ...readPlan(plan) })); },
    exportPlan: (name, data) => {
      const file = new File([window.Backup.pack([{ name, data }])], `${name.replace(/[^\w -]+/g, '').trim().replace(/\s+/g, '-') || 'floor-plan'}.json`, { type: 'application/json' });
      const url = URL.createObjectURL(file);
      download(file.name, url);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    clear: (p) => {
      if (!confirm(`Clear everything in “${p.name}”? The project stays, but its drawing is emptied.`)) return;
      if (p.id === projects.current().id) {
        commit([], state.layers, { floors: [], floor: Fl.GROUND });
        $('projects').close();
        say('Project cleared. Undo brings it back.');
        return;
      }
      projects.clear(p.id);
      manage.render();
      syncNow();
    },
    reload: () => { switching = true; location.reload(); },
    settle: (first, second, takeSecond) => {
      save();
      const was = account.meta().map[second];
      let changed;
      try { changed = projects.settle(first, second, takeSecond, was ? { was: was.remote } : {}); }
      catch { say('There is no room to keep both while choosing. Export one first.'); return; }
      if (changed) { switching = true; location.reload(); return; }
      manage.render();
      showConflictNote();
      syncNow();
    },
  });

  let conflictLater = false;
  function showConflictNote() {
    const { items } = projects.list();
    const waiting = items.filter((p) => p.conflict && items.some((o) => o.id === p.conflict.of));
    $('conflict-note').hidden = conflictLater || !waiting.length;
    if (waiting.length) {
      const first = items.find((o) => o.id === waiting[0].conflict.of);
      $('conflict-note').querySelector('span').textContent = `“${first.name}” was changed in two places. Both versions are kept.`;
    }
  }
  $('conflict-choose').addEventListener('click', () => openHome());
  $('conflict-later').addEventListener('click', () => { conflictLater = true; showConflictNote(); });

  /* A file brought in from the Projects window is always added beside what is there, never written over it. */
  $('project-import').addEventListener('click', () => $('project-file').click());
  $('project-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 3e7) throw new Error('too large');
      const data = JSON.parse(await file.text());
      const every = window.Backup.unpack(data) || [{ name: file.name.replace(/\.json$/i, ''), plan: data }];
      addSets(data);
      for (const { name, plan } of every) {
        const clean = readPlan(plan);
        if (!clean.elements.length && (plan.elements || []).length) throw new Error('nothing readable');
        projects.add(name, JSON.stringify({ ...plan, ...clean }));
      }
      manage.render();
      say(every.length === 1 ? `Imported “${every[0].name}”.` : `Imported ${every.length} projects.`);
      syncNow();
    } catch { say('That file is not a floor plan saved by this app, or there is no room for it.'); }
  });

  /* The other person's project is fetched only when asked for, and kept here marked as theirs. */
  async function openShared(entry) {
    const res = await account.request('GET', `/sync/shared/plan?owner=${encodeURIComponent(entry.owner)}&id=${encodeURIComponent(entry.id)}`);
    if (res.status !== 200 || !usable(res.data)) { say(res.error || 'That project could not be opened.'); return; }
    try {
      const id = projects.add(res.name, res.data, {
        shared: { owner: entry.owner, remote: entry.id, role: res.role, rev: res.rev, as: account.user(), hash: window.Account.hash(planText(res.name.trim().slice(0, 40), res.data)) },
      });
      switchProject(id);
    } catch { say('There is no room on this device for that project.'); }
  }

  function showSharedNote() {
    const now = projects.current();
    const was = viewOnly;
    viewOnly = !!(now.shared && now.shared.role === 'view');
    document.body.classList.toggle('view-only', viewOnly);
    if (viewOnly !== was) setTool(viewOnly ? 'pan' : 'draw');
    $('shared-note').hidden = !now.shared;
    if (now.shared) {
      $('shared-note').querySelector('span').textContent = now.shared.role === 'edit'
        ? `${now.shared.owner} shares this with you. Your changes are saved to their project.`
        : `View only: this is ${now.shared.owner}’s project. To change things, make your own copy.`;
    }
  }
  $('shared-dismiss').addEventListener('click', () => { $('shared-note').hidden = true; });
  $('shared-copy').addEventListener('click', () => {
    try {
      const id = projects.add(`${projects.current().name} (my copy)`, JSON.stringify(stored()));
      switchProject(id);
    } catch { say('There is no room left to keep another project.'); }
  });

  const openHome = () => {
    closePopups();
    manage.reset();
    manage.render();
    $('projects').showModal();
    syncNow(); // what is shared with you, and what was deleted elsewhere, arrive while it is open
  };
  $('project-button').addEventListener('click', openHome);
  $('home-button').addEventListener('click', openHome);
  $('projects-close').addEventListener('click', () => $('projects').close());
  $('project-new').addEventListener('click', () => openSetup('new'));
  $('project-scale').addEventListener('click', () => openSetup('edit'));
  $('opt-scale').addEventListener('click', () => { $('menu').open = false; openSetup('edit'); });

  /* ---------- pieces that have been redrawn (js/versions.js) ---------- */

  const redrawnHere = (seen) => window.Versions.news(Fl.everything(state), seen, hasNewLook);

  /* Give every piece of these models a look, on all floors. Undo takes it back. */
  function setLooks(models, look) {
    const over = (list) => list.map((e) => (e.style === 'model' && models.includes(e.model) && hasNewLook(e) ? withLook(e, look) : e));
    commit(over(state.elements), state.layers, { floors: state.floors.map((f) => (f.elements ? { ...f, elements: over(f.elements) } : f)) });
    listLooks();
  }

  /* A small picture of one piece as it would be drawn with a look. */
  function lookPicture(el, look) {
    const canvas = control('canvas', { width: 192, height: 192 });
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', look === 1 ? 'The original' : 'The new drawing');
    const piece = { ...withLook(el, look), id: 't', layer: 't', c: { x: 0, y: 0 }, angle: 0, lift: 0, label: '' };
    const paint = () => {
      const picture = solidThumb([piece], undefined, /chandelier/.test(el.model) ? 0.3 : 0);
      if (picture) canvas.getContext('2d').drawImage(framed(picture), 0, 0, 192, 192);
    };
    const usable = () => { try { if (thumbnail3d({ type: 'furniture', w: 1, h: 1 })) paint(); } catch { /* the words still say what changed */ } };
    if (look === 1) Mo.ensure(el.model).then(usable, () => {});
    else usable();
    return canvas;
  }

  function listLooks() {
    const rows = redrawnHere(0).map(({ model, what, pieces }) => {
      const kept = pieces.every((e) => !window.Redrawn.own(e)), row = control('li', {});
      const words = control('div', {});
      words.append(control('strong', { textContent: `${nameOf(pieces[0])}${pieces.length > 1 ? `, ${pieces.length} of them` : ''}` }),
        control('p', { className: 'note', textContent: what }));
      const both = control('div', { className: 'looks-pair' });
      for (const [look, label] of [[1, 'Original'], [0, 'New']]) {
        const button = control('button', { type: 'button' });
        button.setAttribute('aria-pressed', String(look === 1 ? kept : !kept));
        button.append(lookPicture(pieces[0], look), control('span', { textContent: label }));
        button.addEventListener('click', () => setLooks([model], look));
        both.append(button);
      }
      row.append(words, both);
      return row;
    });
    $('looks-list').replaceChildren(...rows);
  }

  function seenLooks() {
    $('looks-note').hidden = true;
    if (state.seenLooks === window.Versions.REVISION) return;
    state.seenLooks = window.Versions.REVISION;
    save();
  }
  function openLooks() {
    $('menu').open = false;
    closePopups();
    seenLooks();
    listLooks();
    $('looks').showModal();
  }
  $('opt-looks').addEventListener('click', openLooks);
  // offered in the menu only while this plan holds a piece that has more than one drawing
  $('menu').addEventListener('toggle', () => { if ($('menu').open) $('opt-looks').hidden = !redrawnHere(0).length; });
  $('looks-see').addEventListener('click', openLooks);
  $('looks-ok').addEventListener('click', seenLooks);
  $('looks-close').addEventListener('click', () => $('looks').close());
  $('looks-all-old').addEventListener('click', () => setLooks(redrawnHere(0).map((n) => n.model), 1));
  $('looks-all-new').addEventListener('click', () => setLooks(redrawnHere(0).map((n) => n.model), 0));

  /* On opening a plan: if pieces in it look different from before, keep a copy of it as it was and say so. */
  async function checkLooks() {
    const news = redrawnHere(state.seenLooks);
    if (!news.length) { state.seenLooks = window.Versions.REVISION; return; }
    await backupNow();
    const count = news.reduce((n, x) => n + x.pieces.length, 0);
    $('looks-words').textContent = `There are new drawings for ${count === 1 ? 'one piece' : `${count} pieces`} in this plan.`;
    $('looks-note').hidden = false;
  }

  /* ---------- backups ---------- */

  const COPIED = 'floorplan.copied.v1', CHANGED = 'floorplan.changed.v1', LATER = 'floorplan.later.v1';
  const DAY = 86400000;
  const backups = window.Backup.create();
  let backupTimer, backupsWork = true;

  const readTime = (key) => { try { return Number(localStorage.getItem(key)) || 0; } catch { return 0; } };
  const writeTime = (key, time) => { try { localStorage.setItem(key, String(time)); } catch { /* full */ } };
  function noteChange() { writeTime(CHANGED, Date.now()); }
  function noteCopied() { writeTime(COPIED, Date.now()); $('remind').hidden = true; }

  function backupNow() {
    clearTimeout(backupTimer);
    backupTimer = undefined;
    if (switching || viewOnly || !Fl.everything(state).length) return Promise.resolve();
    const { id, name } = projects.current();
    return backups.add(id, name, stored()).then(() => { backupsWork = true; }, () => { backupsWork = false; });
  }
  // at most every ten seconds, so drawing is never held up
  function scheduleBackup() {
    if (backupTimer === undefined) backupTimer = setTimeout(backupNow, 10000);
  }
  window.addEventListener('pagehide', backupNow);

  function remind() {
    let copied = readTime(COPIED);
    if (!copied) { copied = Date.now() - 6 * DAY; writeTime(COPIED, copied); } // first asked after a day
    $('remind').hidden = !(state.elements.length >= 8 && Date.now() - copied > 7 * DAY
      && readTime(CHANGED) > copied && Date.now() > readTime(LATER));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { backupNow(); syncNow({ pushOnly: true }); }
    else { remind(); syncNow(); }
  });
  $('remind-later').addEventListener('click', () => { writeTime(LATER, Date.now() + DAY); $('remind').hidden = true; });

  /* Every project in one file, handed to the share sheet so it can go to Files. */
  async function saveEverything() {
    save();
    const { current, items } = projects.list();
    const text = window.Backup.pack(items.map((p) => ({ name: p.name, data: p.id === current ? JSON.stringify(stored()) : p.data })), Date.now(), mySets());
    const day = new Date().toISOString().slice(0, 10);
    const file = new File([text], `floor-plans-backup-${day}.json`, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); noteCopied(); showBackupStatus(); return; }
      catch (error) { if (error.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(file);
    download(file.name, url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    noteCopied();
    showBackupStatus();
  }

  /* Sets from a backup join the ones here; a set of the same name already here is left as it is. */
  function addSets(data) {
    const here = mySets(), more = window.Backup.setsIn(data).filter((s) => !here.some((h) => h.name === s.name));
    if (more.length) keepSets([...here, ...more]);
  }

  function addProjects(list) {
    let added = 0;
    try {
      for (const { name, plan } of list) {
        const clean = readPlan(plan);
        projects.add(name, JSON.stringify({ ...plan, ...clean }));
        added++;
      }
    } catch { say(`There was only room for ${added} of ${list.length} projects.`); return; }
    $('backups').close();
    say(`Added ${added} project${added === 1 ? '' : 's'}. Open them from the project name at the top.`);
  }

  async function restoreVersion(version) {
    try {
      await backupNow(); // what is on screen now is kept too
      const plan = await backups.plan(version);
      const clean = readPlan(plan);
      if (version.project === projects.current().id && !Fl.everything(state).length) {
        // nothing to lose: bring back the settings along with the drawing
        switching = true;
        localStorage.setItem(STORE, JSON.stringify(plan));
        projects.rename(version.name);
        location.reload();
      } else if (version.project === projects.current().id) {
        closePopups();
        selected.clear();
        Object.assign(state.images, clean.images);
        state.materials = window.MatLib.clean([...state.materials, ...clean.materials]); // none made since is lost
        state.active = clean.active;
        $('backups').close();
        commit(clean.elements, clean.layers, { floors: clean.floors, floor: clean.floor, wallHeight: plan.wallHeight, lot: clean.lot, roof: clean.roof, grade: clean.grade });
        fit();
        say('Restored. Undo brings back what you had.');
      } else {
        addProjects([{ name: `${version.name} (restored)`.slice(0, 40), plan }]);
      }
    } catch { say('That copy could not be restored.'); }
  }

  function showBackupStatus(extra) {
    const copied = readTime(COPIED) > 0 && readTime(COPIED) >= readTime(CHANGED);
    $('backups-status').textContent = extra || (account.signedIn() && !sync.problem && sync.last && copied ? 'Your plans are saved to your account, and automatic copies are on.' : !backupsWork ? 'Automatic copies are not working in this browser. Save a copy of everything.'
      : copied ? 'Your latest work has been saved outside this browser.' : 'Automatic copies are on.');
  }

  async function openBackups(message) {
    $('menu').open = false;
    closePopups();
    await backupNow();
    let versions = [];
    try { versions = await backups.list(); } catch { backupsWork = false; }
    showBackupStatus(message);
    const when = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const rows = versions.map((v) => {
      const row = control('li', {});
      const words = control('span', { textContent: `${v.name}, ${when.format(v.time)}, ${v.count} item${v.count === 1 ? '' : 's'}` });
      const back = control('button', { type: 'button', textContent: 'Restore' });
      back.addEventListener('click', () => restoreVersion(v));
      row.append(words, back);
      return row;
    });
    $('backup-list').replaceChildren(...(rows.length ? rows : [control('li', { textContent: 'None yet.' })]));
    if (!$('backups').open) $('backups').showModal();
  }

  $('opt-backups').addEventListener('click', () => openBackups());
  $('backups-close').addEventListener('click', () => $('backups').close());
  $('backup-save').addEventListener('click', saveEverything);
  $('remind-save').addEventListener('click', saveEverything);
  $('backup-open').addEventListener('click', () => $('file').click());

  /* ---------- account and sync ---------- */

  /* Accounts are by invitation: there is no public sign-up. Without one the app still works, and keeps
     everything on this device only. */
  const account = window.Account.create();
  const sync = { busy: false, again: null, timer: undefined, last: 0, problem: '', remote: null, shared: null, waiting: [] };
  const SYNC_MAX = 8000000, NOTE = 'floorplan.note';

  // the words beside a plan count as part of it; without any, the fingerprint is what it always was
  const planText = (name, data, info) => (info ? `${name}\n${data}\n${JSON.stringify(info)}` : `${name}\n${data}`);
  const usable = (text) => { try { const plan = JSON.parse(text); return !!plan && Array.isArray(plan.elements); } catch { return false; } };
  function localPlans(meta) {
    const { current, items } = projects.list();
    // projects shared by someone else are theirs: they are never put in this account
    return items.filter((p) => !p.shared).map((p) => {
      const data = p.id === current ? JSON.stringify(stored()) : (p.data || '');
      const info = window.Manage.info(p.info);
      return {
        id: p.id, name: p.name, data, info, hash: window.Account.hash(planText(p.name, data, info)),
        get empty() { try { return !Fl.everything(JSON.parse(data)).length; } catch { return true; } },
        current: p.id === current,
      };
    });
  }

  function accountStatus(text, bad = false) {
    $('account-status').textContent = text;
    $('account-status').classList.toggle('bad', bad);
  }
  function syncStatusText() {
    if (!account.signedIn()) return '';
    if (sync.busy) return 'Syncing…';
    if (sync.problem) return sync.problem;
    return sync.last ? `Saved to your account at ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(sync.last)}.` : 'Not synced yet.';
  }
  function refreshStatus() {
    if ($('start').open) renderStart();
    $('opt-account').hidden = false;
    $('opt-account').textContent = account.signedIn() ? `Account (${account.user()})…` : 'Account…';
    if ($('account').open && account.signedIn() && $('account-code').hidden) accountStatus(syncStatusText(), !!sync.problem);
    if ($('backups').open) showBackupStatus();
    $('projects-status').textContent = account.signedIn() ? syncStatusText() : 'Not signed in: projects are kept on this device only.';
    // projects arriving from online appear in an open list
    if ($('projects').open && !sync.busy) manage.refresh();
  }

  function scheduleSync() {
    if (!account.signedIn() || sync.timer !== undefined) return;
    sync.timer = setTimeout(() => { sync.timer = undefined; syncNow({ pushOnly: true }); }, 8000);
  }

  /* Send what changed here and fetch what changed elsewhere. Nothing is thrown away:
     a plan changed in two places is kept as two plans. */
  async function syncNow(options = {}) {
    if (!account.signedIn() || switching) return;
    // one at a time; whoever asks while it runs waits for the round that includes their change
    if (sync.busy) {
      sync.again = { pushOnly: sync.again ? sync.again.pushOnly && !!options.pushOnly : !!options.pushOnly, manual: !!options.manual };
      return new Promise((resolve) => sync.waiting.push(resolve));
    }
    await syncRound(options);
  }
  async function syncRound({ pushOnly = false, manual = false } = {}) {
    if (!account.signedIn() || switching) return;
    sync.busy = true;
    sync.problem = '';
    refreshStatus();
    const notes = [];
    let reload = false;
    try {
      // what was saved while everyone shared one space comes into the owner's account, once, under the same ids
      const before = account.meta();
      if (account.role() === 'owner' && !before.adopted) {
        const taken = await account.request('POST', '/admin/adopt-shared', {});
        if (taken.status === 200) {
          account.saveMeta({ ...before, adopted: true, owner: before.owner === 'shared' ? account.user() : before.owner });
        }
      }
      const list = await account.request('GET', '/sync/plans');
      if (list.status !== 200) throw new Error(list.status === 0 ? 'Offline. It will sync when you are back online.' : (list.error || 'Sync failed.'));
      const store = account.meta();
      if (store.owner && store.owner !== 'shared' && store.owner !== account.user() && localPlans().some((p) => !p.empty)) {
        if (!window.confirm(`The plans on this iPad belong to another account. Add them to ${account.user()}?`)) {
          await account.signOut();
          say('Signed out. The plans on this iPad were not added.');
          return;
        }
      }
      if (store.owner !== account.user()) { store.owner = account.user(); store.map = {}; }
      const map = store.map;
      const keep = () => account.saveMeta(store);
      sync.remote = list.plans;
      // who each of your projects is shared with, for the list
      for (const [localId, known] of Object.entries(map)) {
        const there = list.plans.find((p) => p.id === known.remote);
        if (there && there.shares) projects.update(localId, { sharedTo: there.shares.map((s) => s.username).join(', ') || null });
      }
      const local = localPlans();
      const actions = window.Account.decide(local, map, list.plans, { pushOnly });
      const find = (id) => local.find((l) => l.id === id);

      const push = async (item, remote, base) => {
        if (item.data.length > SYNC_MAX) { notes.push(`"${item.name}" is too big to sync.`); return; }
        // a cleared project is saved as an empty drawing
        const res = await account.request('PUT', '/sync/plan', { id: remote, name: item.name, base, info: item.info, data: item.data || JSON.stringify({ elements: [], layers: [M.newLayer('Plan')] }) });
        if (res.status === 200) { map[item.id] = { remote, rev: res.rev, hash: item.hash }; keep(); return; }
        if (res.status === 409) { await conflict(item, remote, res); return; }
        if (res.status === 413 || res.status === 400) { notes.push(res.error); return; }
        throw new Error(res.status === 0 ? 'Offline. It will sync when you are back online.' : (res.error || 'Sync failed.'));
      };
      // changed in two places: the other copy is kept as its own plan, and this one is sent on top
      const conflict = async (item, remote, other) => {
        // every floor's drawing, whichever floor each copy was left on
        const drawn = (text) => { try { const data = JSON.parse(text); return JSON.stringify([Fl.all(data).map((f) => [f.id, f.elements]), data.lot || null, data.roof || null, data.grade || null]); } catch { return text; } };
        if (other.data && !other.deleted && !(other.name === item.name && drawn(other.data) === drawn(item.data))) {
          try {
            projects.add(`${other.name} (other device)`, other.data, { conflict: { of: item.id } });
            notes.push(`"${item.name}" changed on two devices. The other version is saved as "${other.name} (other device)".`);
          } catch { notes.push(`"${item.name}" changed on two devices, and there was no room to keep the other version.`); return; }
        }
        const res = await account.request('PUT', '/sync/plan', { id: remote, name: item.name, base: other.rev, info: item.info, data: item.data });
        if (res.status === 200) { map[item.id] = { remote, rev: res.rev, hash: item.hash }; keep(); }
      };
      const fetchPlan = async (remote) => {
        const res = await account.request('GET', `/sync/plan?id=${encodeURIComponent(remote)}`);
        if (res.status !== 200) throw new Error(res.status === 0 ? 'Offline. It will sync when you are back online.' : (res.error || 'Sync failed.'));
        try {
          const plan = JSON.parse(res.data);
          if (!plan || !Array.isArray(plan.elements)) return null;
        } catch { return null; }
        return res;
      };

      for (const a of actions) {
        if (a.do === 'push') await push(find(a.local), a.remote, a.base);
        else if (a.do === 'conflict') {
          const other = await fetchPlan(a.remote);
          if (other) await conflict(find(a.local), a.remote, other);
        } else if (a.do === 'pull' && a.local === null) {
          const got = await fetchPlan(a.remote);
          if (!got) continue;
          try {
            const info = window.Manage.info(got.info);
            const id = projects.add(got.name, got.data, info ? { info } : {});
            const name = projects.list().items.find((p) => p.id === id).name;
            map[id] = { remote: a.remote, rev: got.rev, hash: window.Account.hash(planText(name, got.data, info)) };
            keep();
          } catch { notes.push(`There was no room on this iPad for "${got.name}".`); }
        } else if (a.do === 'pull') {
          const item = find(a.local);
          const got = await fetchPlan(a.remote);
          if (!got) continue;
          // typing since the sync began means this plan is left for the next round
          if (item.current) {
            if (window.Account.hash(planText(projects.current().name, JSON.stringify(stored()), item.info)) !== item.hash) continue;
            switching = true;
            localStorage.setItem(STORE, got.data);
            projects.rename(got.name);
            projects.update(item.id, { info: window.Manage.info(got.info) });
            map[item.id] = { remote: a.remote, rev: got.rev, rehash: true };
            keep();
            reload = true;
          } else {
            try {
              const info = window.Manage.info(got.info);
              projects.replace(item.id, got.name, got.data);
              projects.update(item.id, { info });
              const name = projects.list().items.find((p) => p.id === item.id).name;
              map[item.id] = { remote: a.remote, rev: got.rev, hash: window.Account.hash(planText(name, got.data, info)) };
              keep();
            } catch { notes.push(`There was no room on this iPad for "${got.name}".`); }
          }
        } else if (a.do === 'removeLocal') {
          const item = find(a.local);
          if (!item.current) projects.trash(item.id, { was: a.remote || (map[item.id] && map[item.id].remote) });
          delete map[a.local];
          keep();
          notes.push(`"${item.name}" was deleted on another device${item.current ? '. This copy stays because it is open.' : '.'}`);
        } else if (a.do === 'deleteRemote') {
          await account.request('DELETE', `/sync/plan?id=${encodeURIComponent(a.remote)}&base=${a.base}`);
          delete map[a.forget];
          keep();
        } else if (a.do === 'forget') {
          delete map[a.forget];
          keep();
        }
      }
      keep();
      reload = (await syncShared({ pushOnly, notes })) || reload;
      for (const gone of projects.purge()) delete map[gone.id];
      if (reload) {
        if (notes.length) { try { sessionStorage.setItem(NOTE, notes[0]); } catch { /* the page still reloads */ } }
        location.reload();
        return;
      }
      sync.last = Date.now();
      if (!notes.some((n) => /too big|no room/.test(n))) noteCopied();
      sync.problem = notes.find((n) => /too big|no room/.test(n)) || '';
      if (manual || notes.length) say(notes[0] || 'Synced.');
    } catch (error) {
      sync.problem = error.message || 'Sync failed.';
      if (manual) say(sync.problem);
    } finally {
      sync.busy = false;
      refreshStatus();
      showConflictNote();
      const next = sync.again;
      sync.again = null;
      const waiting = sync.waiting.splice(0);
      if (next && !switching) setTimeout(() => Promise.resolve(syncNow(next)).then(() => waiting.forEach((done) => done())), 0);
      else waiting.forEach((done) => done());
    }
  }

  /* Projects other people share with this account. Their copy is the truth: a clash keeps yours as your own
     project beside it, and nothing of yours is written over theirs. Returns true when the page must reload. */
  async function syncShared({ pushOnly, notes }) {
    const mine = () => projects.list().items.filter((p) => p.shared && p.shared.as === account.user());
    if (pushOnly && !mine().some((p) => p.shared.role === 'edit')) return false;
    const list = await account.request('GET', '/sync/shared');
    if (list.status !== 200) return false;
    sync.shared = list.plans;
    let reload = false;
    // copies left by another account that used this device go, unless changed here
    for (const p of projects.list().items) {
      if (p.shared && p.shared.as !== account.user() && p.id !== projects.current().id
        && window.Account.hash(planText(p.name, p.data || '')) === p.shared.hash) projects.remove(p.id);
    }
    const own = (name, data, of) => {
      try { projects.add(`${name} (my changes)`.slice(0, 40), data, { conflict: { of } }); return true; } catch { return false; }
    };
    for (const p of mine()) {
      const held = p.shared;
      const current = p.id === projects.current().id;
      const data = !current ? p.data || '' : held.role === 'view' ? localStorage.getItem(STORE) || '' : JSON.stringify(stored());
      const hash = window.Account.hash(planText(p.name, data));
      const there = list.plans.find((x) => x.owner === held.owner && x.id === held.remote);
      const todo = window.Account.decideShared({ hash }, held, there);
      const mark = (patch) => projects.update(p.id, { shared: { ...held, ...patch } });
      // (a clash records the new role itself, once your changes are safely copied out)
      if (there && there.role !== held.role && todo !== 'conflict') {
        held.role = there.role;
        mark({});
        // what can be done with the open project has changed: load it afresh
        if (current) {
          save();
          switching = true;
          reload = true;
          notes.push(held.role === 'edit' ? `You can now edit "${p.name}".` : `"${p.name}" is now view only.`);
          continue;
        }
      }
      const address = `/sync/shared/plan?owner=${encodeURIComponent(held.owner)}&id=${encodeURIComponent(held.remote)}`;
      if (todo === 'remove') {
        if (projects.remove(p.id) !== 'removed') { switching = true; reload = true; }
        notes.push(`"${p.name}" is no longer shared with you.`);
      } else if (todo === 'keep') {
        projects.update(p.id, { shared: null });
        notes.push(`"${p.name}" is no longer shared with you. Your changed copy is kept as your own project.`);
        if (current) showSharedNote();
      } else if (todo === 'push') {
        const res = await account.request('PUT', '/sync/shared/plan', { owner: held.owner, id: held.remote, base: held.rev, data });
        if (res.status === 200) mark({ rev: res.rev, hash });
      } else if (!pushOnly && (todo === 'pull' || todo === 'conflict')) {
        const got = await account.request('GET', address);
        if (got.status !== 200 || !usable(got.data)) continue;
        if (todo === 'conflict' && got.data !== data) {
          if (!own(p.name, data, p.id)) { notes.push(`There was no room to keep your changes to "${p.name}".`); continue; }
          notes.push(`Your changes to "${p.name}" are saved as "${p.name} (my changes)"; ${held.owner}’s version is now shown.`);
        }
        const name = got.name.trim().slice(0, 40);
        held.role = got.role;
        if (current) {
          const now = held.role === 'view' || viewOnly ? localStorage.getItem(STORE) || '' : JSON.stringify(stored());
          if (!viewOnly && window.Account.hash(planText(projects.current().name, now)) !== hash) continue;
          switching = true;
          localStorage.setItem(STORE, got.data);
          projects.rename(name);
          mark(got.role === 'view' ? { rev: got.rev, hash: window.Account.hash(planText(name, got.data)) } : { rev: got.rev, rehash: true });
          reload = true;
        } else {
          projects.replace(p.id, name, got.data);
          mark({ rev: got.rev, hash: window.Account.hash(planText(name, got.data)) });
        }
      }
    }
    return reload;
  }

  /* A plan fetched while open is saved in its own words; its fingerprint is taken once it is loaded here. */
  function settleFetched(opened) {
    const store = account.meta();
    const now = projects.current();
    const info = window.Manage.info(now.info);
    if (now.shared && (now.shared.rehash || now.shared.hash === window.Account.hash(planText(now.name, opened)))) {
      const { rehash, ...shared } = now.shared;
      // a view-only copy is never written back, so it is remembered as it arrived
      const kept = shared.role === 'view' ? opened : JSON.stringify(stored());
      projects.update(now.id, { shared: { ...shared, hash: window.Account.hash(planText(now.name, kept)) } });
      return;
    }
    const entry = store.map[now.id];
    if (entry && (entry.rehash || entry.hash === window.Account.hash(planText(now.name, opened, info)))) {
      entry.hash = window.Account.hash(planText(now.name, JSON.stringify(stored()), info));
      delete entry.rehash;
      account.saveMeta(store);
    }
  }

  /* ---------- the account window ---------- */

  let accountMode = 'in';
  const NAME_OK = /^[a-z0-9_-]{3,32}$/, EMAIL_OK = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;

  function setAccountMode(mode) {
    accountMode = mode;
    const joining = mode === 'new';
    $('acc-tab-in').setAttribute('aria-pressed', String(!joining));
    $('acc-tab-new').setAttribute('aria-pressed', String(joining));
    $('acc-password').textContent = joining ? 'Create account with a password' : 'Sign in with password';
    $('acc-passkey').textContent = joining ? 'Create account with Face ID or Touch ID' : 'Sign in with Face ID or Touch ID';
    $('acc-pass').autocomplete = joining ? 'new-password' : 'current-password';
    $('acc-hint').textContent = joining
      ? 'Pick a name using letters, numbers, dashes or underscores. A passkey has nothing to remember; a password needs at least 10 characters. You can add the other later.'
      : 'Your plans on this iPad stay as they are. Plans in the account are added next to them.';
    $('acc-passkey').hidden = !account.passkeys();
    $('acc-forgot').hidden = joining;
    $('acc-email-row').hidden = !joining;
    $('acc-invite-row').hidden = !joining;
    $('acc-name-label').textContent = joining ? 'Account name' : 'Account name or email';
    $('acc-recover').hidden = true;
  }

  function showAccountView() {
    const signed = account.signedIn();
    $('account-out').hidden = signed || !$('account-code').hidden;
    $('account-in').hidden = !signed || !$('account-code').hidden;
    if (signed && $('account-code').hidden) renderAccount();
    else if (!signed) accountStatus('Sign in to keep your plans safe online and open them on other devices.');
  }

  async function renderAccount() {
    $('acc-user').textContent = account.user();
    $('acc-invite-new').textContent = '';
    renderPeople();
    accountStatus(syncStatusText(), !!sync.problem);
    const me = await account.request('GET', '/auth/me');
    if (me.status !== 200) { showAccountView(); if (me.status === 0) accountStatus(me.error, true); return; }
    const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    const row = (text, label, action, hint) => {
      const li = control('li', {});
      li.append(control('span', { textContent: text }));
      if (label) {
        const b = control('button', { type: 'button', textContent: label, 'aria-label': hint });
        b.addEventListener('click', action);
        li.append(b);
      }
      return li;
    };
    $('acc-keys').replaceChildren(...(me.passkeys.length ? me.passkeys.map((k) => row(`${k.name}, added ${when.format(k.created)}`, 'Remove', async () => {
      const res = await account.request('POST', '/auth/passkey/remove', { id: k.id });
      if (res.status === 200) renderAccount(); else accountStatus(res.error, true);
    }, `Remove passkey ${k.name}`)) : [row('None yet.')]));
    const mailing = me.email && me.email.address;
    $('acc-email-status').textContent = me.pendingEmail ? `Waiting for you to confirm ${me.pendingEmail}. Enter the code from the email below.`
      : mailing ? `${me.email.address} is confirmed. You can sign in with it, reset your password by email, and email plans to yourself.` : 'No email yet. Add one to reset your password by email and to email plans to yourself.';
    $('acc-email-label').textContent = mailing ? 'Change email address' : 'Email address';
    $('acc-emailrm').hidden = !mailing && !me.pendingEmail;
    $('acc-verify').hidden = !me.pendingEmail;
    sync.mail = !!mailing;
    $('acc-pw-title').textContent = me.hasPassword ? 'Change password' : 'Add a password';
    $('acc-pw-label').textContent = me.hasPassword ? 'New password (10 or more characters)' : 'Password (10 or more characters)';
    const ago = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    $('acc-devices').replaceChildren(...me.sessions.map((s) => row(
      `${s.device}${s.current ? ' (this one)' : ''}, last used ${ago.format(s.last)}`, s.current ? '' : 'Sign out',
      async () => { await account.request('POST', '/auth/sessions/revoke', { id: s.id }); renderAccount(); }, `Sign ${s.device} out`)));
  }

  function openAccount() {
    $('menu').open = false;
    closePopups();
    if (!$('account').open) $('account').showModal();
    $('account-code').hidden = true;
    setAccountMode(accountMode);
    showAccountView();
  }

  async function finishSignIn(res) {
    if (!res.ok) { accountStatus(res.message, true); return; }
    const email = accountMode === 'new' ? $('acc-email').value.trim() : '';
    $('acc-email').value = '';
    let emailNote = '';
    if (email) {
      const sent = await account.request('POST', '/auth/email/add', { email });
      emailNote = sent.status === 200 ? `A code was sent to ${email}. Enter it under Email.` : (sent.error || 'The email could not be sent.');
    }
    $('acc-pass').value = '';
    $('acc-newpass').value = '';
    $('acc-invite').value = '';
    showKeyState(); // signing in changes what the shared AI and the defaults are
    refreshStatus();
    if (res.recovery) {
      $('acc-recovery').textContent = res.recovery;
      $('account-code').hidden = false;
      $('account-out').hidden = true;
      $('account-in').hidden = true;
      accountStatus(`Account ready. ${emailNote}`.trim());
    } else { showAccountView(); if (emailNote) accountStatus(emailNote); }
    syncNow({ manual: true });
  }

  const busyWhile = async (buttons, work) => {
    buttons.forEach((b) => { b.disabled = true; });
    try { return await work(); } finally { buttons.forEach((b) => { b.disabled = false; }); }
  };
  const enteredName = () => {
    const name = $('acc-name').value.trim().toLowerCase();
    if (name.includes('@') && (accountMode === 'in' || !$('acc-recover').hidden) && EMAIL_OK.test(name)) return name;
    if (!NAME_OK.test(name)) { accountStatus('The name needs 3 to 32 letters, numbers, dashes or underscores.', true); $('acc-name').focus(); return ''; }
    return name;
  };

  /* ---------- the owner's list of people ---------- */

  async function renderPeople() {
    $('acc-people').hidden = account.role() !== 'owner';
    if ($('acc-people').hidden) return;
    const got = await account.request('GET', '/admin/members');
    if (got.status !== 200) return;
    const when = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
    const item = (text, label, hint, action) => {
      const li = control('li', {});
      li.append(control('span', { textContent: text }));
      if (label) {
        const b = control('button', { type: 'button', textContent: label, 'aria-label': hint });
        b.addEventListener('click', () => busyWhile([b], action));
        li.append(b);
      }
      return li;
    };
    const change = async (path, body) => {
      const res = await account.request('POST', path, body);
      if (res.status !== 200) accountStatus(res.error || 'That did not work.', true);
      await renderPeople();
    };
    $('acc-members').replaceChildren(
      ...got.members.map((m) => (m.role === 'owner' ? item(`${m.username} (owner)`)
        : item(`${m.username}${m.note ? `, ${m.note}` : ''}${m.disabled ? ', access removed' : ''}`, m.disabled ? 'Restore' : 'Remove access',
          `${m.disabled ? 'Restore' : 'Remove'} access for ${m.username}`, () => change('/admin/access', { username: m.username, disabled: !m.disabled })))),
      ...got.invites.map((v) => item(`Invite not used yet${v.note ? `, ${v.note}` : ''}, until ${when.format(v.expires)}`, 'Cancel',
        `Cancel the invite ${v.note}`, () => change('/admin/invite/cancel', { id: v.id }))));
  }
  $('acc-invite-form').addEventListener('submit', (e) => {
    e.preventDefault();
    busyWhile([$('acc-invite-go')], async () => {
      const res = await account.request('POST', '/admin/invite', { note: $('acc-invite-note').value.trim() });
      if (res.status !== 200) { accountStatus(res.error || 'That did not work.', true); return; }
      $('acc-invite-note').value = '';
      $('acc-invite-new').textContent = `Invite code: ${res.code}. Send it to one person; it works once, for two weeks. It is not shown again.`;
      await renderPeople();
    });
  });

  $('opt-account').addEventListener('click', openAccount);
  $('account-close').addEventListener('click', () => $('account').close());
  $('acc-tab-in').addEventListener('click', () => setAccountMode('in'));
  $('acc-tab-new').addEventListener('click', () => setAccountMode('new'));
  $('acc-forgot').addEventListener('click', () => { $('acc-recover').hidden = !$('acc-recover').hidden; });
  $('acc-passkey').addEventListener('click', () => {
    const name = enteredName();
    if (!name) return;
    busyWhile([$('acc-passkey'), $('acc-password')], async () => finishSignIn(accountMode === 'new'
      ? await account.signUpWithPasskey(name, window.Account.deviceName(), $('acc-invite').value)
      : await account.signInWithPasskey(name, window.Account.deviceName())));
  });
  $('acc-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = enteredName();
    if (!name) return;
    if (!$('acc-pass').value) { accountStatus('Enter a password, or use Face ID or Touch ID.', true); $('acc-pass').focus(); return; }
    busyWhile([$('acc-passkey'), $('acc-password')], async () => finishSignIn(accountMode === 'new'
      ? await account.signUpWithPassword(name, $('acc-pass').value, window.Account.deviceName(), $('acc-invite').value)
      : await account.signInWithPassword(name, $('acc-pass').value, window.Account.deviceName())));
  });
  $('acc-sendcode').addEventListener('click', () => {
    const who = enteredName();
    if (!who) return;
    busyWhile([$('acc-sendcode')], async () => {
      const res = await account.request('POST', '/auth/reset/request', { username: who });
      accountStatus(res.status === 200 ? 'If that account has a confirmed email, a code is on its way. It works for 15 minutes.' : (res.error || 'That did not work.'), res.status !== 200);
    });
  });
  $('acc-recover').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = enteredName();
    if (!name) return;
    const code = $('acc-code').value.trim();
    const emailed = /^\d{6}$/.test(code.replace(/\s/g, ''));
    busyWhile([...$('acc-recover').querySelectorAll('button')], async () => finishSignIn(emailed
      ? await account.reset(name, code, $('acc-newpass').value, window.Account.deviceName())
      : await account.recover(name, code, $('acc-newpass').value, window.Account.deviceName())));
  });
  $('acc-emailform').addEventListener('submit', (e) => {
    e.preventDefault();
    busyWhile([$('acc-emailgo')], async () => {
      const res = await account.request('POST', '/auth/email/add', { email: $('acc-emailin').value });
      if (res.status !== 200) { accountStatus(res.error || 'That did not work.', true); return; }
      $('acc-emailin').value = '';
      await renderAccount();
      accountStatus('A code is on its way. Enter it below.');
    });
  });
  $('acc-verify').addEventListener('submit', (e) => {
    e.preventDefault();
    busyWhile([...$('acc-verify').querySelectorAll('button')], async () => {
      const res = await account.request('POST', '/auth/email/verify', { code: $('acc-verifycode').value });
      if (res.status !== 200) { accountStatus(res.error || 'That did not work.', true); return; }
      $('acc-verifycode').value = '';
      await renderAccount();
      accountStatus('Email confirmed.');
    });
  });
  $('acc-emailrm').addEventListener('click', () => busyWhile([$('acc-emailrm')], async () => {
    const res = await account.request('POST', '/auth/email/remove', {});
    if (res.status !== 200) { accountStatus(res.error || 'That did not work.', true); return; }
    await renderAccount();
    accountStatus('Email removed.');
  }));
  $('acc-code-done').addEventListener('click', () => {
    $('acc-recovery').textContent = '';
    $('account-code').hidden = true;
    showAccountView();
  });
  $('acc-sync').addEventListener('click', () => syncNow({ manual: true }));
  $('acc-signout').addEventListener('click', async () => {
    await account.signOut();
    setAccountMode('in');
    refreshStatus();
    showAccountView();
    accountStatus('Signed out. Plans on this iPad stay.');
  });
  $('acc-addkey').addEventListener('click', () => busyWhile([$('acc-addkey')], async () => {
    const res = await account.addPasskey(window.Account.deviceName());
    if (res.ok) renderAccount(); else accountStatus(res.message, true);
  }));
  $('acc-setpw').addEventListener('submit', (e) => {
    e.preventDefault();
    busyWhile([$('acc-setpw-go')], async () => {
      const res = await account.request('POST', '/auth/password/set', { password: $('acc-setpass').value });
      if (res.status !== 200) { accountStatus(res.error, true); return; }
      $('acc-setpass').value = '';
      if (res.recovery) {
        $('acc-recovery').textContent = res.recovery;
        $('account-code').hidden = false;
        $('account-in').hidden = true;
      } else accountStatus('Password saved.');
      renderAccount();
    });
  });
  $('acc-delete').addEventListener('submit', (e) => {
    e.preventDefault();
    busyWhile([...$('acc-delete').querySelectorAll('button')], async () => {
      const res = await account.request('POST', '/auth/delete', { confirm: $('acc-del-name').value.trim().toLowerCase() });
      if (res.status !== 200) { accountStatus(res.error, true); return; }
      account.set(null);
      account.saveMeta({ owner: null, map: {} });
      $('acc-del-name').value = '';
      accountStatus('Account deleted. The plans on this iPad stay.');
      refreshStatus();
      showAccountView();
    });
  });
  account.onchange(() => { if (!account.signedIn()) { sync.remote = null; sync.shared = null; } refreshStatus(); if ($('account').open && $('account-code').hidden) showAccountView(); });
  window.addEventListener('online', () => syncNow());


  /* ---------- start screen ---------- */

  let starting = false; // the very first visit has no plan to carry on with

  let guest = false;     // chose to go on without an account, until the page is next opened
  let gateFlow = false;  // the account sheet was opened from the start screen

  function renderStart() {
    const { current, items } = projects.list();
    const gated = !account.signedIn() && !guest;
    for (const id of ['start-gate']) $(id).hidden = !gated;
    for (const id of ['start-account', 'start-continue-box', 'start-recent-box']) if (gated) $(id).hidden = true;
    document.querySelector('#start > .actions').hidden = gated;
    if (gated) return;
    const now = items.find((p) => p.id === current);
    const signed = account.signedIn();
    $('start-who').textContent = signed ? `Signed in as ${account.user()}. ${syncStatusText()}` : 'Sign in to keep your plans safe online and open them on other devices.';
    $('start-account').hidden = false;
    $('start-account-btn').textContent = signed ? 'Account' : 'Sign in';
    $('start-continue-box').hidden = starting;
    $('start-continue').textContent = `Continue “${now.name}”`;
    $('start-new').textContent = starting ? 'Start a plan' : 'New project';
    $('start-new').classList.toggle('primary', starting);
    $('start-recent-box').hidden = starting || items.length < 2;
    $('start-recent').replaceChildren(...items.filter((p) => p.id !== current).sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 6).map((p) => {
      const row = control('li', {});
      const open = control('button', { type: 'button', textContent: p.name });
      open.addEventListener('click', () => switchProject(p.id));
      row.append(open);
      return row;
    }));
  }

  function openStart(first = false) {
    $('menu').open = false;
    closePopups();
    starting = first;
    renderStart();
    if (!$('start').open) $('start').showModal();
    const gated = !account.signedIn() && !guest;
    (gated ? $('gate-in') : first ? $('start-new') : $('start-continue')).focus();
  }

  const gateTo = (mode) => { gateFlow = true; $('start').close(); setAccountMode(mode); openAccount(); };
  $('gate-in').addEventListener('click', () => gateTo('in'));
  $('gate-new').addEventListener('click', () => gateTo('new'));
  $('gate-guest').addEventListener('click', () => { guest = true; renderStart(); $(starting ? 'start-new' : 'start-continue').focus(); });
  $('account').addEventListener('close', () => {
    if (!gateFlow) return;
    gateFlow = false;
    openStart(starting);
  });

  $('opt-start').addEventListener('click', () => openStart());
  $('start-continue').addEventListener('click', () => $('start').close());
  $('start-new').addEventListener('click', () => { $('start').close(); openSetup(starting ? 'first' : 'new'); });
  $('start-file').addEventListener('click', () => { $('start').close(); $('file').click(); });
  $('start-backups').addEventListener('click', () => { $('start').close(); openBackups(); });
  $('start-account-btn').addEventListener('click', () => { $('start').close(); openAccount(); });
  $('start').addEventListener('cancel', (e) => { if (starting) e.preventDefault(); });

  /* ---------- 3D view ---------- */

  let three = null;
  // made before anything else listens for the 3D window closing
  workspace = window.Workspace.create({
    dialog: $('three'), stage, select: $('three-layout'), grip: $('split-grip'), corner: $('float-corner'), bar: $('three').querySelector('.three-bar'),
    onPlaced: () => {
      $('three-close').textContent = $('three').open && workspace && workspace.docked() ? 'Close 3D' : 'Back to plan';
      if (three && $('three').open) three.redraw();
    },
    onRefresh: () => { if (three && $('three').open && $('three-wait').hidden) { put3d(true); levelButtons(); } },
  });
  const HEIGHTS = { ft: [['7 ft', 2.1336], ['8 ft', 2.4384], ['9 ft', 2.7432], ['10 ft', 3.048], ['12 ft', 3.6576]],
    m: [['2.1 m', 2.1], ['2.4 m', 2.4], ['2.7 m', 2.7], ['3 m', 3], ['3.6 m', 3.6]] };
  const wallHeight = () => (state.wallHeight >= 1.5 && state.wallHeight <= 8 ? state.wallHeight : HEIGHTS[state.units][1][1]);
  /* The ground against the house: as set on the house, or else as the property's spot levels put it there. */
  const groundNow = (floors) => (window.Terrain ? window.Terrain.against(floors || Fl.all(state, wallHeight()), state.lot, state.grade) : state.grade || null);
  const floorsNow = () => {
    const floors = Object.assign(Fl.all(state, wallHeight()), { roof: state.roof || null, lot: state.lot || null });
    return Object.defineProperty(floors, 'grade', { get: () => groundNow(floors) }); // worked out only if asked for
  };
  const climb = () => Fl.climb(state, wallHeight()); // how far a staircase here has to go
  const drop = () => Fl.drop(state, wallHeight()); // and how far one going down has to drop
  const SHOW_KEY = 'floorplan.floorshow.v1';
  const SITE_KEY = 'floorplan.site.v1';
  const SEASON_KEY = 'floorplan.season.v1';
  const siteKind = () => window.Site.choice(`${localStorage.getItem(SITE_KEY) || window.Site.DEFAULT}${localStorage.getItem(SEASON_KEY) ? `:${localStorage.getItem(SEASON_KEY)}` : ''}`);
  // only homes can be seen half built
  const showSite = () => {
    if (!window.Site) return; // shown when the 3D shapes arrive
    const { kind, season } = siteKind();
    $('three-site').value = kind;
    $('three-season').value = season;
    $('three-season').disabled = kind === 'none';
    $('three-season').querySelector('[value="build"]').disabled = !['street', 'lane', 'duplex', 'town'].includes(kind);
  };
  showSite();
  $('three-season').addEventListener('change', (e) => {
    localStorage.setItem(SITE_KEY, $('three-site').value);
    localStorage.setItem(SEASON_KEY, e.target.value);
    showSite();
    put3d(true);
  });
  $('three-site').addEventListener('change', (e) => {
    localStorage.setItem(SITE_KEY, e.target.value);
    showSite();
    put3d(true);
  });
  let inEye = false, shownMesh = null; // standing inside, the floor above is built too

  /* ---------- daylight: the usual one, or the sun where the house stands ---------- */
  const DAYLIGHT_KEY = 'floorplan.daylight.v1';
  let daylight = { on: false, date: '', time: 12, cloud: 0 };
  try { daylight = { ...daylight, ...JSON.parse(localStorage.getItem(DAYLIGHT_KEY)) }; } catch { /* default */ }
  if (!/^\d{4}-\d\d-\d\d$/.test(daylight.date)) daylight.date = new Date().toISOString().slice(0, 10);
  const clockText = (t) => `${((Math.floor(t) + 11) % 12) + 1}:${String(Math.round((t % 1) * 60)).padStart(2, '0')} ${t < 12 ? 'am' : 'pm'}`;
  /* The sun and light asked for, as { env, north }, or null for the usual daylight. */
  const siteDay = () => {
    const env = daylight.on ? window.Sun.environment(state.lot, daylight.date, daylight.time, { cloud: daylight.cloud }) : null;
    return env && { env, north: state.lot.north || 0 };
  };
  /* Puts the controls and the live view in step with the daylight chosen and the site's own place. */
  function showDaylight() {
    const day = siteDay();
    $('three-daylight').value = daylight.on ? 'site' : '';
    for (const e of $('three-settings-row').querySelectorAll('.three-when')) e.hidden = !daylight.on;
    for (const e of [$('three-date'), $('three-clock'), $('three-cloud')]) e.closest('label').hidden = !day;
    $('three-date').value = daylight.date;
    $('three-clock').value = daylight.time;
    $('three-cloud').value = daylight.cloud;
    $('three-clock-said').textContent = clockText(daylight.time);
    $('three-sun-note').textContent = !daylight.on ? '' : !day ? 'Give the site a latitude first: Site, then Boundary and street.'
      : `${day.env.phase[0].toUpperCase()}${day.env.phase.slice(1)}. Sun ${Math.round(day.env.altitude)}° up, bearing ${Math.round(day.env.bearing)}°.${day.env.offsetIsGuess ? ' The site has no time zone, so this is sun time, not clock time.' : ''}${three?.style() ? ' The drawn look stays softly lit indoors; choose Realistic to see this light on the walls.' : ''}`;
    // the hour set here is the hour of a photo too
    $('render-time').disabled = !!day;
    $('render-time').title = day ? 'Taken from the site\'s date and time, under 3D settings' : '';
    three?.daylight(day);
  }
  const setDaylight = (change) => {
    daylight = { ...daylight, ...change };
    try { localStorage.setItem(DAYLIGHT_KEY, JSON.stringify(daylight)); } catch { /* kept for this visit */ }
    showDaylight();
  };
  $('three-daylight').addEventListener('change', (e) => setDaylight({ on: e.target.value === 'site' }));
  $('three-date').addEventListener('change', (e) => { if (e.target.value) setDaylight({ date: e.target.value }); });
  $('three-clock').addEventListener('input', (e) => setDaylight({ time: +e.target.value }));
  $('three-cloud').addEventListener('change', (e) => setDaylight({ cloud: +e.target.value }));
  let proposed = null; // the plan with suggestions carried out, to look at in 3D before any is accepted
  function look3d(floors) {
    proposed = floors;
    $('three-edit').hidden = true; // what is not accepted cannot be edited
    $('three-proposed').hidden = false;
    $('three-open').click();
  }
  function put3d(keep) {
    shownMesh = model3d();
    three.show(shownMesh, keep);
    showDaylight();
  }
  let overhead = false;
  function model3d() {
    const options = { current: state.floor, show: $('three-show').value, usual: state.wallThickness, peek: inEye, lights: (state.design || {}).lights, site: `${siteKind().kind}:${siteKind().season}`,
      roof: $('three-roof').checked && !overhead ? state.roof || null : null, // from above is for looking into the rooms
      grade: groundNow(), lot: state.lot || null, levels: levelLines };
    $('three-roof-row').hidden = !state.roof;
    const floors = proposed || (preview ? previewFloors() : floorsNow()), key = JSON.stringify([floors, state.layers, options]);
    if (lastBuilt.key !== key) lastBuilt = { key, mesh: window.Mesh3D.stack(floors, { ...options, seen: (f) => M.visibleElements(f) }) };
    return lastBuilt.mesh;
  }

  /* ---------- carrying on where you left off ---------- */
  const session = window.Session.create();
  const RESTORING = 'floorplan.restoring3d';
  let camera3d = null;      // the last 3D camera, kept after the view is closed
  let resume3d = null;      // what to put back when 3D next opens
  let sessionTimer;
  function keepSession() {
    clearTimeout(sessionTimer);
    sessionTimer = undefined;
    if (switching || !stage.clientWidth) return;
    const open = $('three').open;
    if (open && three && $('three-wait').hidden) {
      const pressedView = $('three').querySelector('[data-view][aria-pressed="true"]');
      camera3d = { open: true, view: pressedView ? pressedView.dataset.view : 'house', camera: three.pose() };
    }
    session.write(projects.current().id, {
      view: { cx: (stage.clientWidth / 2 - view.x) / view.scale, cy: (stage.clientHeight / 2 - view.y) / view.scale, scale: view.scale },
      tool, library: !$('library').hidden,
      three: camera3d && { ...camera3d, open },
    });
  }
  const keepSoon = () => { if (sessionTimer === undefined) sessionTimer = setTimeout(keepSession, 700); };
  for (const type of ['pointerup', 'wheel', 'keyup']) document.addEventListener(type, keepSoon, { capture: true, passive: true });
  window.addEventListener('pagehide', keepSession);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepSession(); });

  function restoreSession() {
    const kept = session.read(projects.current().id);
    if (!kept) return;
    if (kept.view) {
      view.scale = kept.view.scale;
      view.x = stage.clientWidth / 2 - kept.view.cx * view.scale;
      view.y = stage.clientHeight / 2 - kept.view.cy * view.scale;
      draw();
    }
    if (kept.tool && document.querySelector(`[data-tool="${CSS.escape(kept.tool)}"]`)) setTool(kept.tool);
    if (kept.library) showLibrary(true);
    camera3d = kept.three;
    resume3d = kept.three;
    // if putting 3D back is what crashed the page last time, leave it closed
    let failed = false;
    try { failed = !!sessionStorage.getItem(RESTORING); sessionStorage.removeItem(RESTORING); } catch { failed = true; }
    if (kept.three && kept.three.open && !failed && !$('start').open) {
      try { sessionStorage.setItem(RESTORING, '1'); } catch { return; }
      $('three-open').click();
    }
  }

  $('preview-3d').addEventListener('click', () => {
    if ($('three-show')) localStorage.setItem(SHOW_KEY, 'all');
    $('three-open').click();
  });
  $('three-open').addEventListener('click', () => {
    closePopups();
    if (!visible().some((el) => el.type !== 'image')) { say('Draw something first.'); return; }
    // already beside the plan: bring it up to date rather than opening it again
    if ($('three').open) { build3d(); return; }
    const choices = HEIGHTS[state.units];
    $('three-height').replaceChildren(...choices.map(([name, v]) => new Option(name, v)));
    const near = choices.reduce((best, c) => (Math.abs(c[1] - wallHeight()) < Math.abs(best[1] - wallHeight()) ? c : best));
    $('three-height').value = near[1];
    $('three-show-row').hidden = state.floors.length < 2;
    $('three-show').value = localStorage.getItem(SHOW_KEY) || 'up';
    levelButtons();
    inEye = false;
    workspace.show();
    // a big plan takes a moment to build, so the window and its notice are put on screen first
    $('three-wait').hidden = false;
    requestAnimationFrame(() => setTimeout(build3d));
  });
  function build3d() {
    if (!$('three').open) return;
    try {
      if ($('three-canvas').dataset.lost) renewCanvas();
      if (!three) three = window.View3D.create($('three-canvas'), { plain: plain3d, onLamps: (text) => { $('three-lamps').textContent = text; }, ...editHooks });
      // in colour, at eye level where the person stands on the plan, each time it opens
      let saved = 'drawn';
      try { saved = localStorage.getItem('floorplan.style3d.v1') === 'real' ? 'real' : 'drawn'; } catch { /* default */ }
      setLook(saved);
      $('three-ceiling').value = localStorage.getItem(CEILING_KEY) || 'inside';
      three.ceilings($('three-ceiling').value);
      put3d();
      if (!state.person) standAtStart();
      if (!seen3d) { openFirstView(); seen3d = true; try { localStorage.setItem(SEEN_3D, '1'); } catch (e) { /* only a hint */ } draw(); }
      showView('house'); // needs the model, to know how big the house is; also the view to step back to
      if (resume3d && resume3d.camera && !preview) {
        // back to the view and camera it was closed with
        showView(resume3d.view);
        three.setPose(resume3d.camera);
      } else if (state.person && !preview) showView('eye');
      resume3d = null;
      setTimeout(() => { try { sessionStorage.removeItem(RESTORING); } catch { /* nothing to clear */ } }, 2500);
      doorsLabel();
      $('three-wait').hidden = true;
      $('three-wait').textContent = 'Building the 3D view…';
    } catch (error) {
      $('three').close();
      say(plain3d ? CRASHED : error.message);
    }
  }
  const CEILING_KEY = 'floorplan.ceilings.v1';
  $('three-ceiling').addEventListener('change', (e) => {
    localStorage.setItem(CEILING_KEY, e.target.value);
    three.ceilings(e.target.value);
  });
  $('three-roof').addEventListener('change', () => { put3d(true); });
  $('three-show').addEventListener('change', (e) => {
    localStorage.setItem(SHOW_KEY, e.target.value);
    put3d();
    showView('house');
    levelButtons();
  });
  /* One button for each level, and one for the whole stack. */
  function levelButtons() {
    const seg = $('three-levels'), floors = preview ? [] : floorsNow(), all = $('three-show').value === 'all';
    seg.hidden = floors.length < 2;
    const button = (text, on, id) => {
      const b = control('button', { type: 'button', textContent: text });
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => showLevel(id));
      return b;
    };
    seg.replaceChildren(...floors.map((f) => button(f.name.replace(/ floor$/i, ''), !all && f.id === (state.floor || Fl.GROUND), f.id)), button('All levels', all, null));
  }
  /* Looks at another level: it becomes the floor being drawn, so it can be walked through and edited. */
  function showLevel(id) {
    if ($('three-edit').getAttribute('aria-pressed') === 'true') $('three-edit').click();
    const inside = three.inside(), view = $('three').querySelector('[data-view][aria-pressed="true"]').dataset.view;
    leaveInside(); // remembers where they stood
    if (!id) $('three-show').value = 'all';
    else {
      if (id !== (state.floor || Fl.GROUND)) goFloor(Fl.switchTo(state, id, wallHeight()));
      if ($('three-show').value === 'all') $('three-show').value = 'up';
    }
    localStorage.setItem(SHOW_KEY, $('three-show').value);
    heightChoice();
    levelButtons();
    put3d();
    if (inside && id) {
      // somewhere with a floor under their feet on this level
      const at = state.person;
      if (!at || !visible().some((e) => e.type === 'room' && G.pointInPolygon(at, M.ring(e)))) standAtStart();
      showView('eye');
    } else showView(id ? view === 'eye' ? 'house' : view : 'house');
  }
  function heightChoice() {
    const near = HEIGHTS[state.units].reduce((best, c) => (Math.abs(c[1] - wallHeight()) < Math.abs(best[1] - wallHeight()) ? c : best));
    $('three-height').value = near[1];
  }
  $('three-height').addEventListener('change', (e) => {
    state.wallHeight = Number(e.target.value);
    // what hangs from the ceiling moves up or down with it
    state.elements = state.elements.map((el) => (el.hung ? { ...el, lift: Math.max(0, +(wallHeight() - heightOf(el)).toFixed(3)) } : el.reach ? reaching(el) : keepStair(el)));
    save();
    put3d(true);
  });
  const STYLE_KEY = 'floorplan.style3d.v1';
  const pressed = (attribute, value) => {
    for (const b of $('three').querySelectorAll(`[data-${attribute}]`)) b.setAttribute('aria-pressed', String(b.dataset[attribute] === value));
  };
  /* Drawn and realistic are kept for next time; lines is only for looking. */
  function setLook(name) {
    three.look(name === 'lines' ? 'lines' : 'colour');
    if (name !== 'lines') {
      three.style(name === 'drawn');
      try { localStorage.setItem(STYLE_KEY, name); } catch { /* not kept */ }
    }
    pressed('look', name);
    if (shownMesh) showDaylight(); // its note depends on the look
  }
  for (const b of $('three').querySelectorAll('[data-look]')) b.addEventListener('click', () => setLook(b.dataset.look));
  $('three-settings').addEventListener('click', () => {
    const open = $('three-settings-row').hidden;
    $('three-settings-row').hidden = !open;
    $('three-settings').setAttribute('aria-expanded', String(open));
    $('three-settings').closest('.three-bar').classList.toggle('more', open); // on a small screen the rest of the bar shows with it
  });
  /* Standing inside: your height sets how high the eyes are, a little under the top of the head. */
  const PEOPLE = { ft: [['4 ft (child)', 1.2192], ['5 ft', 1.524], ['5 ft 6 in', 1.6764], ['6 ft', 1.8288], ['6 ft 6 in', 1.9812]],
    m: [['1.2 m (child)', 1.2], ['1.5 m', 1.5], ['1.65 m', 1.65], ['1.8 m', 1.8], ['2 m', 2]] };
  const PERSON_KEY = 'floorplan.person.v1';
  const eyeOf = (person) => person * 0.94;
  const WHO_KEY = 'floorplan.who.v1';
  /* Another person brings their own height with them, a child seeing the house from lower down; it can still be changed. */
  $('three-who').addEventListener('change', (e) => {
    const [, , look] = window.Walker.PEOPLE.find(([key]) => key === e.target.value);
    const nearest = PEOPLE[state.units].reduce((best, c) => (Math.abs(c[1] - look.tall) < Math.abs(best[1] - look.tall) ? c : best));
    localStorage.setItem(WHO_KEY, e.target.value);
    localStorage.setItem(PERSON_KEY, nearest[1]);
    $('three-person').value = nearest[1];
    three.person(e.target.value);
    keepGait({ eye: undefined });
    showEyeHigh(eyeOf(nearest[1]));
    three.eyeHeight(eyeOf(nearest[1]));
  });
  const WALK_HINT = window.matchMedia('(pointer: coarse)').matches ? 'Drag to look. Tap a spot to walk there.'
    : 'Drag to look around. Click a spot to walk there. Keyboard: W A S D, Shift to hurry.';
  const showTour = (on) => {
    $('three-tour').setAttribute('aria-pressed', String(on));
    $('three-tour').textContent = on ? 'Stop' : 'Walk me through';
  };
  /* How walking feels, kept on this device: speed, the width of the view and the height of the eyes. */
  const GAIT_KEY = 'floorplan.walking.v1';
  const gaitKept = () => { try { return JSON.parse(localStorage.getItem(GAIT_KEY)) || {}; } catch { return {}; } };
  const keepGait = (more) => { try { localStorage.setItem(GAIT_KEY, JSON.stringify({ ...gaitKept(), ...more })); } catch { /* for this visit only */ } };
  const eyeSaid = (high) => (state.units === 'ft' ? `${Math.floor(high / 0.3048)} ft ${Math.round((high % 0.3048) / 0.0254) % 12} in` : `${high.toFixed(2)} m`);
  const showEyeHigh = (high) => { $('three-eye-high').value = high.toFixed(2); $('three-eye-said').textContent = eyeSaid(+high.toFixed(2)); };
  const pick = (select, value) => { select.value = [...select.options].reduce((best, o) => (Math.abs(+o.value - value) < Math.abs(+best.value - value) ? o : best)).value; };
  $('three-speed').addEventListener('change', (e) => { keepGait({ speed: +e.target.value }); three.walking({ speed: +e.target.value }); });
  $('three-fov').addEventListener('change', (e) => { keepGait({ fov: +e.target.value }); three.walking({ fov: +e.target.value }); });
  $('three-eye-high').addEventListener('input', (e) => { keepGait({ eye: +e.target.value }); showEyeHigh(+e.target.value); three.eyeHeight(+e.target.value); });
  const showEye = (on) => {
    for (const id of ['three-eye-row', 'three-pad']) $(id).hidden = !on;
    $('three-zoom').hidden = on; // indoors, pinching walks instead
    for (const e of $('three-settings-row').querySelectorAll('.three-walking')) e.hidden = !on;
    showTour(false);
    document.querySelector('.three-hint').textContent = on
      ? WALK_HINT
      : 'Drag to turn. Pinch to zoom. Two fingers slide the view.';
  };
  const goInside = (at) => {
    const choices = PEOPLE[state.units];
    $('three-person').replaceChildren(...choices.map(([name, v]) => new Option(name, v)));
    $('three-who').replaceChildren(...window.Walker.PEOPLE.map(([key, name]) => new Option(name, key)));
    $('three-who').value = localStorage.getItem(WHO_KEY) || 'woman';
    three.person($('three-who').value);
    const saved = Number(localStorage.getItem(PERSON_KEY)) || choices[2][1];
    $('three-person').value = choices.reduce((best, c) => (Math.abs(c[1] - saved) < Math.abs(best[1] - saved) ? c : best))[1];
    showEye(true);
    const gait = gaitKept(), high = gait.eye >= 0.9 && gait.eye <= 2 ? gait.eye : eyeOf(Number($('three-person').value));
    pick($('three-speed'), gait.speed || 1.4);
    pick($('three-fov'), gait.fov || 0.52);
    three.walking({ speed: +$('three-speed').value, fov: +$('three-fov').value });
    showEyeHigh(high);
    three.stand(high, at);
    $('three-canvas').focus();
  };
  // back on the plan, the person is left where they walked to
  const leaveInside = () => {
    if (!three || !three.inside()) return;
    state.person = { x: three.eye.x, y: three.eye.z, yaw: three.eye.yaw };
    save();
    draw();
  };
  $('three').addEventListener('close', leaveInside);
  $('three').addEventListener('close', () => { proposed = null; $('three-edit').hidden = false; $('three-proposed').hidden = true; });
  /* The button filled in is always the view on screen. Tapping it again puts the camera back. */
  function showView(name) {
    inEye = name === 'eye';
    overhead = name === 'top';
    if (model3d() !== shownMesh) put3d(true);
    if (name === 'eye') {
      pressed('view', 'eye');
      goInside(state.person && { x: state.person.x, z: state.person.y, yaw: state.person.yaw });
      return;
    }
    leaveInside();
    three.frameAll(name === 'top');
    showEye(false);
    pressed('view', name);
  }
  for (const b of $('three').querySelectorAll('[data-view]')) b.addEventListener('click', () => showView(b.dataset.view));
  for (const b of $('three').querySelectorAll('[data-camera]')) {
    b.addEventListener('click', () => {
      three.follow(b.dataset.camera === 'behind'); pressed('camera', b.dataset.camera);
      document.querySelector('.three-hint').textContent = b.dataset.camera === 'behind' ? 'Hold the arrows to walk them. Drag to look around them.' : WALK_HINT;
    });
  }
  $('three-person').addEventListener('change', (e) => {
    localStorage.setItem(PERSON_KEY, e.target.value);
    keepGait({ eye: undefined });
    showEyeHigh(eyeOf(Number(e.target.value)));
    three.eyeHeight(eyeOf(Number(e.target.value)));
  });
  $('three-tour').addEventListener('click', () => showTour(three.walkthrough()));
  for (const button of $('three-pad').querySelectorAll('button')) {
    const name = button.dataset.walk;
    const stop = () => { three.hold(name, false); button.classList.remove('held'); };
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      three.hold(name, true);
      button.classList.add('held');
      showTour(false);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, stop);
  }
  $('three-in').addEventListener('click', () => three.zoom(0.8));
  $('three-out').addEventListener('click', () => three.zoom(1.25));
  $('three-close').addEventListener('click', () => { keepSession(); $('three').close(); });
  $('three').addEventListener('close', () => { resume3d = camera3d; keepSoon(); });
  /* The browser can throw the 3D drawing away when its graphics crash, leaving a blank page. The view is then
     rebuilt on a fresh canvas without the costly effects; if that goes too, only restarting the browser helps. */
  const CRASHED = 'The browser’s 3D graphics crashed. Your plan is saved: close the browser completely, open it again, and try 3D once more.';
  let plain3d = false;
  const resized3d = new ResizeObserver(() => { if (three && $('three').open) three.redraw(); });
  function renewCanvas() {
    const old = $('three-canvas'), fresh = old.cloneNode(false);
    delete fresh.dataset.lost;
    resized3d.unobserve(old);
    old.replaceWith(fresh);
    watchCanvas(fresh);
    three = null;
    plain3d = true;
  }
  function watchCanvas(canvas) {
    resized3d.observe(canvas);
    canvas.addEventListener('webglcontextrestored', () => { delete canvas.dataset.lost; });
    canvas.addEventListener('webglcontextlost', () => {
      canvas.dataset.lost = 'yes';
      // given a moment to come back by itself before it is replaced
      setTimeout(() => {
        if (!canvas.dataset.lost || canvas !== $('three-canvas') || !$('three').open) return;
        $('three-wait').hidden = false;
        if (plain3d) { $('three-wait').textContent = CRASHED; return; }
        $('three-wait').textContent = 'The 3D graphics stopped. Trying a lighter view…';
        renewCanvas();
        setTimeout(build3d, 300);
      }, 1200);
    });
  }
  watchCanvas($('three-canvas'));

  /* ---------- changing things in the 3D view ---------- */

  const editHooks = {
    // walked to the head or foot of a flight: that floor becomes the one stood on
    onFloor: (way) => {
      const floors = floorsNow(), next = floors[floors.findIndex((f) => f.id === (state.floor || Fl.GROUND)) + way];
      if (!next || preview) return;
      state.person = { x: three.eye.x, y: three.eye.z, yaw: three.eye.yaw };
      goFloor(Fl.switchTo(state, next.id, wallHeight()));
      if ($('three-show').value === 'all') $('three-show').value = 'up';
      heightChoice();
      levelButtons();
      put3d(true);
    },
    // while editing a tap chooses a piece; otherwise, standing inside, it walks there
    onTap: (x, y) => {
      if ($('three-edit').getAttribute('aria-pressed') === 'true') edit3d && edit3d.tap(x, y);
      else if (three.walkTo(x, y)) showTour(false);
    },
    onGrab: (x, y) => edit3d && edit3d.grab(x, y),
    onPaint: () => edit3d && edit3d.painted(),
  };
  const spans = new WeakMap(); // the lowest and highest point of each piece, for choosing it by touch
  const probed = new WeakMap();
  const NOTHING = { panes: 0, handles: 0, plates: 0, shelves: null };
  function probe(el) {
    if (!(el.a || el.c) || el.type === 'room') return NOTHING;
    if (!probed.has(el)) { const b = window.Mesh3D.build([el], { height: wallHeight(), usual: state.wallThickness }); probed.set(el, { panes: b.panes, handles: b.handles, plates: b.plates, shelves: b.shelves }); }
    const { panes, handles, plates, shelves } = probed.get(el);
    return { panes, handles, plates, shelves };
  }
  const hasGlass = (el) => !!el.glass || probe(el).panes > 0;
  /* Whether we have drawn a piece ourselves, so that there is a look to choose. */
  const hasNewLook = (el) => el.style === 'model' && window.Redrawn.own({ ...el, look: window.Redrawn.looks(el.model) }) !== null;
  /* The piece with a look chosen for it: 1 for the download it was placed as, 0 for the newest of ours. */
  function withLook(e, look) {
    const { look: _, ...rest } = e;
    if (look) return { ...rest, look };
    // noted on the piece where leaving it off would not give the newest
    return window.Versions.LAUNCHED || window.Versions.OFFERED.includes(e.model) ? { ...rest, look: window.Redrawn.looks(e.model) } : rest;
  }
  $('sel-look').addEventListener('change', () => updateSelected((e) => (hasNewLook(e) ? withLook(e, Number($('sel-look').value)) : e)));

  /* The named kind in its list, and the colour, frosting and surface it is made of. */
  function showGlass(id) {
    const list = $('sel-glass');
    list.value = id;
    if (list.value !== id) list.value = 'own';
    const made = window.Glass.parts(id) || { tint: 'clear', frosted: false, surface: 'smooth' };
    $('sel-glass-tint').value = made.tint;
    $('sel-glass-surface').value = made.surface;
    $('sel-glass-frost').checked = made.frosted;
  }
  $('sel-glass-tint').replaceChildren(...Object.entries(window.Glass.TINTS).map(([id, t]) => new Option(t.name, id)));
  $('sel-glass-surface').replaceChildren(...Object.entries(window.Glass.SURFACES).map(([id, name]) => new Option(name, id)));
  for (const control of ['sel-glass-tint', 'sel-glass-surface', 'sel-glass-frost']) {
    $(control).addEventListener('change', () => {
      const glass = window.Glass.compose($('sel-glass-tint').value, $('sel-glass-frost').checked, $('sel-glass-surface').value);
      updateSelected((e) => (hasGlass(e) ? { ...e, glass } : e));
    });
  }
  $('sel-glass').addEventListener('change', () => updateSelected((e) => {
    const { glass, ...rest } = e;
    return $('sel-glass').value ? { ...rest, glass: $('sel-glass').value } : rest;
  }));
  function boxOf(el) {
    if (el.a && el.b) { // a wall, door or window: a box along its line
      const long = G.dist(el.a, el.b), turn = Math.atan2(el.b.y - el.a.y, el.b.x - el.a.x), c = G.mid(el.a, el.b);
      let lo = 0, hi = wallHeight();
      if (el.type !== 'wall') {
        lo = el.type === 'window' ? (el.lift !== undefined ? el.lift : 0.9) : 0;
        hi = Math.min(wallHeight(), lo + (el.tall > 0 ? el.tall : el.type === 'window' ? 1.2 : 2.1));
      }
      const thick = el.type === 'wall' ? el.thick || state.wallThickness || 0.11 : window.Walls.thicknessAt(state.elements, c, state.wallThickness) + 0.06;
      return { el, c, w: long, h: thick, angle: turn, lo, hi };
    }
    let span = spans.get(el);
    if (!span || span.ceiling !== wallHeight()) {
      const mesh = window.Mesh3D.build([el], { height: wallHeight(), usual: state.wallThickness });
      let lo = Infinity, hi = -Infinity;
      for (const data of [mesh.solid, mesh.clear]) for (let i = 1; i < data.length; i += 10) { lo = Math.min(lo, data[i]); hi = Math.max(hi, data[i]); }
      span = Number.isFinite(lo) ? { lo, hi, ceiling: wallHeight() } : { lo: 0, hi: 0.02, ceiling: wallHeight() };
      spans.set(el, span);
    }
    return { el, c: el.c, w: el.w, h: el.h, angle: el.angle || 0, lo: span.lo, hi: span.hi };
  }
  const STEP = () => (state.units === 'ft' ? 0.0508 : 0.05); // 2 inches, or 5 cm
  /* One button of the bar under the 3D view, done with the same code the plan uses. */
  function actInThree(name, el) {
    if (name === 'add') { showLibraryInThree($('library').hidden); return; }
    if (name === 'undo') { undo(); return; }
    if (!el) return;
    select([el]);
    const press = (id) => $(id).click();
    const size = (change) => { updateSelected(change); reseat(selected); };
    const step = STEP(), tall = () => (el.tall > 0 ? el.tall : boxOf(el).hi - boxOf(el).lo);
    const sizedTo = (value) => size((e) => { const { reach, ...rest } = e; return { ...rest, tall: +Math.max(0.05, value).toFixed(4), sized: true }; });
    const raisedTo = (value) => size((e) => {
      const { sits, hung, liftSet, lift, ...rest } = e;
      const next = value > 0.001 ? { ...rest, lift: +value.toFixed(4), liftSet: true } : rest;
      return next.reach ? reaching(next) : next;
    });
    if (name === 'turn') turnSelected(90);
    else if (name === 'tilt') turnSelected(15);
    else if (name === 'wider' || name === 'narrower') size((e) => ({ ...e, ...(e.model && !(e.tall > 0) ? { tall: +tall().toFixed(4) } : {}), w: Math.max(0.05, +(e.w + (name === 'wider' ? step : -step)).toFixed(4)) }));
    else if (name === 'deeper' || name === 'shallower') size((e) => ({ ...e, ...(e.model && !(e.tall > 0) ? { tall: +tall().toFixed(4) } : {}), h: Math.max(0.05, +(e.h + (name === 'deeper' ? step : -step)).toFixed(4)) }));
    else if (name === 'taller') sizedTo(tall() + step);
    else if (name === 'shorter') sizedTo(tall() - step);
    else if (name === 'raise') raisedTo((el.lift > 0 ? el.lift : 0) + step);
    else if (name === 'lower') raisedTo((el.lift > 0 ? el.lift : 0) - step);
    else if (name === 'ceiling') press('sel-to-ceiling');
    else if (name === 'fill') press('sel-fill-width');
    else if (name === 'copy') duplicateSelected();
    else if (name === 'delete') deleteSelected();
  }
  function moveInThree(el, c) {
    const riders = state.elements.filter((e) => e.sits === el.id), gone = new Set([el.id, ...riders.map((r) => r.id)]);
    const others = visible().filter((o) => !gone.has(o.id));
    let next = { ...el, c };
    if (next.sits) { const { sits, lift, ...rest } = next; next = rest; }
    next = restOn(keepStair(settle(next, others)), others);
    const by = G.sub(next.c, el.c), carriedAlong = new Map(riders.map((r) => [r.id, M.translate(r, by)]));
    commit(state.elements.map((e) => (e.id === el.id ? next : carriedAlong.get(e.id) || e)));
    reseat(new Set([el.id]));
  }
  /* The library panel is borrowed by the 3D window while it is open there. */
  let libraryHome = null;
  function showLibraryInThree(open) {
    const lib = $('library');
    if (open && !libraryHome) { libraryHome = { parent: lib.parentNode, next: lib.nextSibling }; $('three').append(lib); }
    if (open) showLibrary(true);
    else if (libraryHome) {
      showLibrary(false);
      libraryHome.parent.insertBefore(lib, libraryHome.next);
      libraryHome = null;
    }
    $('three-edit-add').setAttribute('aria-pressed', String(open));
  }
  /* So is the panel for the chosen thing: editing in 3D has everything editing on the plan has. */
  let inspectorHome = null;
  function borrowInspector(open) {
    const panel = $('inspector');
    if (open && !inspectorHome) { inspectorHome = { parent: panel.parentNode, next: panel.nextSibling }; $('three').append(panel); }
    else if (!open && inspectorHome) {
      inspectorHome.parent.insertBefore(panel, inspectorHome.next);
      inspectorHome = null;
    }
  }
  $('sel-close').addEventListener('click', () => { if (edit3d) edit3d.refresh(); });
  /* Where a piece added from the 3D view lands: the floor in the middle of the picture. */
  function middleInThree() {
    const box = $('three-canvas').getBoundingClientRect();
    const at = window.Edit3D.onLevel(three.ray(box.left + box.width / 2, box.top + box.height * 0.55), 0);
    if (at && (!three.inside() || Math.hypot(at.x - three.eye.x, at.y - three.eye.z) < 5)) return at;
    return { x: three.eye.x - Math.sin(three.eye.yaw) * 2, y: three.eye.z - Math.cos(three.eye.yaw) * 2 };
  }
  /* The 3D view as a picture, to keep or send: shared where the device can (iPad), downloaded otherwise. */
  async function photoOfThree(picture, kind) {
    if (!three) return;
    const traced = picture instanceof HTMLCanvasElement ? picture : null;
    if (!traced) three.paintNow(); // the drawing is only there to be read straight after it is made
    const from = traced || $('three-canvas'), sheet = document.createElement('canvas');
    sheet.width = from.width;
    sheet.height = from.height;
    const pen = sheet.getContext('2d');
    pen.fillStyle = getComputedStyle(from).backgroundColor.replace('rgba(0, 0, 0, 0)', '#d9d5cf');
    pen.fillRect(0, 0, sheet.width, sheet.height);
    pen.drawImage(from, 0, 0);
    const url = sheet.toDataURL('image/png'); // not toBlob: iPad only shares while the tap still counts
    const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    const name = `${(projects.current().name || 'floor plan').replace(/[\\/:*?"<>|]+/g, ' ').trim()} ${traced ? kind : '3D'}.png`;
    const file = new File([bytes], name, { type: 'image/png' });
    const touch = window.matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
    }
    download(name, URL.createObjectURL(file));
    say('Picture saved.');
  }
  $('three-photo').addEventListener('click', photoOfThree);

  /* A lifelike still of the 3D view, traced on this device. */
  let tracing = null;
  let studioJob = null; // a picture Blender is taking for us
  let photoJob = null; // a picture the photo renderer is taking
  const stopTracing = () => { if (photoJob) photoJob.cancel(); photoJob = null; $('render-progress').hidden = true; window.RenderInfo.stop(); if (studioJob) studioJob.cancel(); studioJob = null; if (tracing) tracing.stop(); tracing = null; $('three-render-view').hidden = true; $('three-render-stage').replaceChildren(); };
  /* The strip lights a kitchen has under its wall cupboards, which the live view does not draw. */
  function underCabinets() {
    const out = [];
    const here = M.visibleElements((proposed || floorsNow()).find((f) => f.id === state.floor));
    if (here.some((el) => { const s = window.Lighting.spec(el); return s && s.kind === 'under'; })) return out;
    for (const el of here) {
      if (!el.c || !window.Spatial.isWallCab(el)) continue;
      const off = window.Mesh3D.offFloor(el, wallHeight());
      if (!off || off.low < 0.9) continue;
      const turn = el.angle || 0, count = Math.max(1, Math.round(el.w / 0.45));
      for (let i = 0; i < count; i++) {
        const along = ((i + 0.5) / count - 0.5) * el.w;
        out.push([el.c.x + Math.cos(turn) * along, off.low - 0.04, el.c.y + Math.sin(turn) * along, 0.22]);
      }
    }
    return out;
  }
  // the photographs of grass, bark, leaves and the rest, fetched the first time a photo is taken
  let photosLoading = null;
  const loadRenderPhotos = () => (photosLoading ||= Promise.all(window.Raytrace.PHOTOS.map((name) => new Promise((resolve) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => { photosLoading = null; resolve(null); }; // try again next time
    picture.src = `textures/${name}.webp`;
  }))));
  function renderPhoto() {
    if (!three) return;
    stopTracing();
    $('three-render-view').hidden = false;
    $('three-render-anyway').hidden = true;
    window.Studio.available().then((yes) => { $('three-render-studio').hidden = !yes; });
    window.RenderInfo.start({ quality: QUALITY_NAMES[$('render-quality').value] });
    if ($('render-quality').value === 'classic') { classicPhoto(); return; }
    $('three-render-save').disabled = true;
    window.PhotoRender.supported().then((info) => {
      if ($('three-render-view').hidden || photoJob) return;
      if (info && window.PhotoRender.heldBack(info)) {
        $('three-render-anyway').hidden = false;
        classicPhoto(`This computer's graphics chip keeps some memory from every detailed photo until the browser is quit, and ${window.PhotoRender.allowance(info)} have been taken, so this one uses the classic renderer: plainer light, and slower to clear.`,
          'Yes. Graphics memory is being spared on this chip.');
      } else if (info) newPhoto(info);
      else classicPhoto('This browser cannot run the photo renderer, so the classic one is used.', 'Yes. This browser has no WebGPU.');
    });
  }
  const QUALITY_NAMES = { auto: 'Auto', draft: 'Draft', photo: 'Photo', best: 'Best', classic: 'Classic' };
  /* What Auto settled on, and what any picture reached, in plain words. */
  function qualityReached(made) {
    const passes = `${made.samples} passes of light`;
    if (made.quality !== 'auto') return `${QUALITY_NAMES[made.quality]}: ${passes}`;
    return made.samples >= window.PhotoRender.QUALITY.photo.least ? `Auto: full photo quality, ${passes}` : `Auto: reduced to finish in reasonable time, ${passes}`;
  }
  /* What the picture shows that the design does not: a light put in for it, or a space left without a ceiling. */
  const lightNote = (meter) => (meter?.filled ? ' No lamp or window lights this view, so a soft light was added to the picture only; it is not part of your design. Add a lamp to light it properly.'
    : meter?.dark ? ' No lamp or window lights this view. Add a lamp, or turn on the soft light and take it again.' : '');
  const overheadNote = () => {
    const open = window.Spaces.openOverhead(M.visibleElements((proposed || floorsNow()).find((f) => f.id === state.floor)));
    return open.length ? ` ${open.join(' and ')} ${open.length > 1 ? 'have' : 'has'} no ceiling, so the sky shows above: select it and pick one under Ceiling.` : '';
  };
  /* The photo renderer: path traced and cleaned of noise, in the browser. */
  async function newPhoto(info) {
    const view = three.shot(), lens = +$('render-lens').value, seen = $('three-canvas'), sheet = document.createElement('canvas');
    const status = $('three-render-status'), bar = $('render-progress');
    const shown = () => {
      if (!sheet.isConnected) $('three-render-stage').replaceChildren(sheet);
    };
    bar.hidden = false;
    bar.value = 0;
    window.RenderInfo.set({ engine: 'Photo renderer (WebGPU path tracing)', gpu: window.RenderInfo.gpuName(info.gpu, window.RenderInfo.webglName()) });
    const job = window.PhotoRender.render({ ...view, lamps: [...view.lamps], fov: Math.atan(Math.tan(view.fov || 0.35) * lens) }, {
      under: underCabinets(),
      aspect: pictureShape(),
      want: { quality: $('render-quality').value, size: $('render-size').value, time: $('render-time').value, lamps: +$('render-lamps').value,
        bright: +$('render-bright').value, upright: $('render-upright').checked, blur: +$('render-blur').value, fill: $('render-fill').checked },
      show: (from) => {
        if (photoJob !== job) return;
        if (sheet.width !== from.width || sheet.height !== from.height) { sheet.width = from.width; sheet.height = from.height; }
        sheet.getContext('2d').drawImage(from, 0, 0);
        shown();
      },
      tell: (stage, done, facts) => {
        if (photoJob !== job) return;
        status.textContent = `${stage}…`;
        bar.value = done;
        window.RenderInfo.set({ progress: done ? `${stage}, ${Math.round(done * 100)}%` : stage, ...(facts && { size: `${facts.width} × ${facts.height} pixels` }) });
      },
    });
    photoJob = job;
    try {
      const made = await job.done;
      if (photoJob !== job) return;
      shown();
      $('three-render-save').disabled = false;
      sheet.dataset.made = JSON.stringify(made);
      window.RenderInfo.finish({ quality: qualityReached(made) + (made.limited ? ', size kept modest for this device' : ''),
        size: `${made.width} × ${made.height} pixels`, progress: 'Finished' });
      status.textContent = `Finished in ${window.RenderInfo.clock(window.RenderInfo.elapsed())}.${made.unclean ? ' The picture could not be cleaned of its grain.' : ''}${lightNote(made.meter)}${overheadNote()}`;
    } catch (error) {
      if (photoJob !== job || error.name === 'AbortError') return;
      console.warn('photo renderer:', error);
      photoJob = null;
      bar.hidden = true;
      classicPhoto(error.tooLarge ? `${error.message} The classic renderer is used instead.` : 'The photo renderer could not finish on this device, so the classic one is used.',
        error.tooLarge ? 'Yes. This view is too large for the photo renderer on this device.' : 'Yes. The photo renderer stopped before finishing.');
      return;
    }
    bar.hidden = true;
    photoJob = null;
  }
  /* The app's first tracer, which needs no WebGPU. */
  /* The picture's width over its height: the shape chosen, or that of the view on screen. */
  const pictureShape = () => +$('render-shape').value || $('three-canvas').clientWidth / $('three-canvas').clientHeight;
  function classicPhoto(note = '', fallback = 'No, you chose it') {
    const view = three.shot(), lens = +$('render-lens').value, seen = $('three-canvas'), sheet = document.createElement('canvas');
    const shape = pictureShape(), chosen = +$('render-size').value;
    const across = shape >= seen.clientWidth / seen.clientHeight ? seen.clientWidth : seen.clientHeight * shape;
    // a chosen size is the longer side; left alone, the size on screen, held to what this renderer manages
    const wide = chosen ? chosen * Math.min(1, shape) : across * Math.min(window.devicePixelRatio || 1, 1.5, 1400 / across, (1100 * shape) / across);
    sheet.width = Math.round(wide);
    sheet.height = Math.round(wide / shape);
    const status = $('three-render-status'), started = Date.now();
    status.textContent = note || 'Preparing the photo…';
    $('three-render-save').disabled = true;
    $('three-render-stage').replaceChildren(sheet);
    window.RenderInfo.set({ engine: 'Classic renderer (WebGL 2)', gpu: window.RenderInfo.tidy(window.RenderInfo.webglName()) || 'Not reported by this browser',
      size: `${sheet.width} × ${sheet.height} pixels`, quality: 'Classic: 300 passes of light', fallback, progress: 'Preparing' });
    requestAnimationFrame(() => setTimeout(async () => {
      const photos = await loadRenderPhotos();
      const looks = window.MatPics.looksIn(view.lists);
      const images = await Promise.all(looks.map((look) => new Promise((resolve) => {
        const picture = new Image();
        picture.onload = () => resolve(picture);
        picture.onerror = () => resolve(null); // that surface keeps its plain pattern
        picture.src = look.url;
      })));
      if (!sheet.isConnected) return;
      try {
        const scene = { ...view, lamps: [...view.lamps, ...underCabinets()], fov: Math.atan(Math.tan(view.fov || 0.35) * lens) };
        const camera = { time: $('render-time').value, lampsAt: +$('render-lamps').value, bright: +$('render-bright').value,
          aperture: +$('render-blur').value, upright: $('render-upright').checked };
        tracing = window.Raytrace.start(sheet, scene, (count, done, wrong) => {
          $('three-render-save').disabled = false;
          const took = Math.round((Date.now() - started) / 1000), percent = Math.round((count / (tracing?.total || 300)) * 100);
          if (wrong || done) window.RenderInfo.finish({ progress: wrong ? 'Stopped' : 'Finished' });
          else window.RenderInfo.set({ progress: `Painting with light, ${percent}%` });
          status.textContent = (note ? `${note} ` : '') + (wrong || (done ? `Finished in ${window.RenderInfo.clock(took)}.` : `Clearing up: ${percent}% after ${took} seconds. You can save it at any point.`));
        }, { ...camera, photos, library: { looks, images } });
      } catch (error) {
        status.textContent = error.message;
        window.RenderInfo.finish({ progress: 'Stopped' });
      }
    }, 30));
  }
  $('three-render').addEventListener('click', renderPhoto);
  $('three-render-anyway').addEventListener('click', () => { window.PhotoRender.takeAnyway(); renderPhoto(); });
  /* The same view taken by Blender, through the studio program on this computer. */
  async function studioPhoto() {
    if (!three) return;
    if (studioJob) studioJob.cancel();
    if (tracing) tracing.stop(); // the graphics card is Blender's now
    tracing = null;
    if (photoJob) photoJob.cancel();
    photoJob = null;
    $('render-progress').hidden = true;
    window.RenderInfo.start({ engine: 'Studio photo (Blender on this computer)', gpu: 'Chosen by Blender', quality: 'Studio' });
    const view = three.shot(), lens = +$('render-lens').value, seen = $('three-canvas'), status = $('three-render-status');
    const aspect = pictureShape(), side = +$('render-size').value || 1920, width = aspect >= 1 ? side : Math.round(side * aspect);
    const height = Math.round(width / aspect);
    $('three-render-save').disabled = true;
    const job = (studioJob = window.Studio.photo({ ...view, fov: Math.atan(Math.tan(view.fov || 0.35) * lens) },
      { under: underCabinets(), width, height, want: { time: $('render-time').value, lamps: +$('render-lamps').value, bright: +$('render-bright').value } },
      (message) => { if (studioJob === job) { status.textContent = message; window.RenderInfo.set({ progress: message }); } }));
    try {
      const picture = await job.done;
      if (studioJob !== job || !picture) return;
      const sheet = document.createElement('canvas');
      sheet.width = picture.width;
      sheet.height = picture.height;
      sheet.getContext('2d').drawImage(picture, 0, 0);
      $('three-render-stage').replaceChildren(sheet);
      $('three-render-save').disabled = false;
      window.RenderInfo.finish({ size: `${picture.width} × ${picture.height} pixels`, progress: 'Finished' });
      status.textContent = 'Studio photo finished.';
    } catch (error) {
      if (studioJob === job) { status.textContent = error.message; window.RenderInfo.finish({ progress: 'Stopped' }); }
    }
    if (studioJob === job) studioJob = null;
  }
  $('three-render-studio').addEventListener('click', studioPhoto);
  // the camera: brightness is applied to the picture as it is, anything else takes it again
  $('render-bright').addEventListener('change', () => (tracing ? tracing.brighten(+$('render-bright').value) : renderPhoto()));
  for (const id of ['quality', 'shape', 'size', 'time', 'lamps', 'lens', 'blur', 'upright']) $(`render-${id}`).addEventListener('change', renderPhoto);
  $('three-render-close').addEventListener('click', stopTracing);
  $('three').addEventListener('close', stopTracing);
  $('three-render-save').addEventListener('click', () => {
    const picture = $('three-render-stage').querySelector('canvas');
    let filled = false; // a picture lit for show says so in its name
    try { filled = !!JSON.parse(picture.dataset.made).meter.filled; } catch { /* the classic renderer keeps no record */ }
    photoOfThree(picture, filled ? 'photo-with-added-light' : 'photo');
  });
  let floorsShown = null;
  const makeEdit3d = () => {
    edit3d = window.Edit3D.create({
      view: () => three,
      pieces: () => visible().filter((el) => (M.BOXED.includes(el.type) && el.w > 0 && el.h > 0 && el.style !== 'floorfill') || (el.a && ['wall', 'door', 'sliding', 'opening', 'window'].includes(el.type))),
      length: (m) => lengthText(m),
      marks: () => window.Render.marks(window.Export.recorder(10, 10, measureWords), state, visible()),
      boxOf,
      isSelected: (id) => selected.has(id),
      select: (el) => { if (el) select([el]); else selected.clear(); refreshInspector(); draw(); },
      describe: (el) => {
        const box = boxOf(el), high = lengthText(box.hi - box.lo);
        return el.c ? `${nameOf(el)}: ${lengthText(el.w)} wide, ${lengthText(el.h)} deep, ${high} high${el.lift > 0 ? `, ${lengthText(el.lift)} off the floor` : ''}`
          : `${nameOf(el)}: ${lengthText(box.w)} long, ${high} high`;
      },
      act: actInThree,
      moveTo: moveInThree,
      rebuild: () => { if (three && $('three').open) put3d(true); },
      mode: (on) => {
        if (on) { // only this floor can be changed, so it is the only one shown
          floorsShown = $('three-show').value;
          $('three-show').value = 'this';
          three.walkthrough(false);
          borrowInspector(true);
        } else {
          showLibraryInThree(false);
          borrowInspector(false);
          if (floorsShown) $('three-show').value = floorsShown;
        }
        levelButtons();
        put3d(true);
      },
    });
  };

  const firstVisit = !localStorage.getItem(STORE);
  const opened = localStorage.getItem(STORE) || '';
  load();
  useMaterials();
  state.elements = window.Spaces.sync(state.elements, state.wallThickness); // plans with walls already drawn in a room
  function evenDepths() {
    const floors = floorsNow(), here = state.floor || Fl.GROUND;
    let any = false;
    const even = floors.map((f) => {
      const out = window.Kitchen.standard(f.elements);
      any = any || !!out;
      return out ? { ...f, elements: out } : f;
    });
    state.depths = 1;
    if (!any) { if (Fl.everything(state).length) save(); return; }
    const next = Fl.patch(even, here);
    commit(next.elements, next.layers, state.floors && state.floors.length ? { floors: next.floors, floor: next.floor, wallHeight: next.wallHeight } : null);
    refreshInspector();
    say('Base cabinets are now all 24" (61 cm) deep, so their counters line up. Undo puts them back.');
  }
  /* Walls a fraction of a degree off are put square, on every floor, as one step that Undo takes back. */
  function squareWalls(asked) {
    const floors = floorsNow(), here = state.floor || Fl.GROUND;
    let walls = 0, items = 0;
    const squared = floors.map((f) => {
      const out = window.Square.floor(f.elements);
      walls += out.walls;
      items += out.items;
      return { ...f, elements: out.elements };
    });
    state.squared = 1;
    if (!walls && !items) { if (Fl.everything(state).length) save(); if (asked) say('Every wall and piece is already square.'); return; }
    const next = Fl.patch(squared, here);
    commit(next.elements, next.layers, state.floors && state.floors.length ? { floors: next.floors, floor: next.floor, wallHeight: next.wallHeight } : null);
    refreshInspector();
    const what = [walls ? `${walls} wall${walls === 1 ? '' : 's'}` : '', items ? `${items} piece${items === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');
    say(`Squared up ${what} that ${walls + items === 1 ? 'was' : 'were'} slightly off. Press Undo to put ${walls + items === 1 ? 'it' : 'them'} back.`);
  }
  $('opt-square').addEventListener('click', () => { closePopups(); squareWalls(true); });
  state.snap = state.snap > 0 ? state.snap : 0.1;
  view.scale = homeScale();
  $('opt-auto').checked = state.autocorrect;
  state.show = { names: true, person: true, warnings: true, tips: true, ...state.show }; // plans saved before names could be hidden show them
  for (const box of document.querySelectorAll('[data-show]')) box.checked = !!state.show[box.dataset.show];
  $('opt-lock').checked = state.lockWalls;
  $('opt-hold').checked = state.holdOrigin;
  $('opt-finger').checked = fingerMoves;
  $('opt-colour').checked = colour;
  $('opt-walls').value = drawing.walls;
  $('opt-weight').value = String(drawing.weight);
  $('opt-snap').value = SNAPPING[state.snapping] ? state.snapping : 'light';
  $('opt-together').checked = state.together;
  $('opt-doubletap').checked = state.doubleTap;
  $('opt-pressure').checked = state.pressure;
  setTool('draw');
  new ResizeObserver(resize).observe(stage);
  resize();
  showProject();
  zoomAt({ x: 0, y: 0 }, 1);
  changed();
  settleFetched(opened);
  remind();
  showConflictNote();
  refreshStatus();
  // what the sync had to say before it reloaded the page
  try {
    const note = sessionStorage.getItem(NOTE);
    if (note) { sessionStorage.removeItem(NOTE); say(note); }
  } catch { /* nothing to show */ }
  syncNow();
  window.addEventListener('focus', () => syncNow()); // picks up what was done on another device
  if (account.signedIn()) account.request('GET', '/auth/me').then((me) => { sync.mail = !!(me.email && me.email.address); });
  // ask the browser not to clear this site when it needs space
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if (!firstVisit) restoreSession();
  if (firstVisit) openStart(true); // a plan that was open before the page reloaded simply stays open
  if (firstVisit) {
    // the plan is gone but copies of it are still here: offer them
    backups.list().then((versions) => {
      if (!versions.length) return;
      $('start').close();
      // closed without restoring: carry on with the usual first questions
      $('backups').addEventListener('close', () => { if (!switching && !state.elements.length) openStart(true); }, { once: true });
      openBackups('Your saved plan was missing, but there are automatic copies below.');
    }, () => {});
  }
  /* ---------- the tabs of Options, and which sections of the item panel stay open ---------- */
  for (const tab of document.querySelectorAll('#menu [role="tab"]')) {
    tab.addEventListener('click', () => {
      for (const other of document.querySelectorAll('#menu [role="tab"]')) {
        const on = other === tab;
        other.setAttribute('aria-selected', String(on));
        $(`pane-${other.dataset.tab}`).hidden = !on;
      }
    });
  }
  const SECTIONS_KEY = 'floorplan.sections';
  const sections = (() => { try { return JSON.parse(localStorage.getItem(SECTIONS_KEY)) || {}; } catch (e) { return {}; } })();
  for (const part of document.querySelectorAll('#inspector details.sec')) {
    if (part.id in sections) part.open = sections[part.id];
    part.firstElementChild.addEventListener('click', () => {
      sections[part.id] = !part.open; // the click has not opened or shut it yet
      try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(sections)); } catch (e) { /* it is only a convenience */ }
    });
  }

  /* ---------- what is fetched after starting (loader.js) ---------- */
  const SET_UP = {
    engine() {
      $('sel-cloth').replaceChildren(...window.Redrawn.UPHOLSTERY.map(([value, name]) => new Option(name, value)));
      $('oe-casing').replaceChildren(...window.Mesh3D.CASINGS.map(([value, name]) => new Option(name, value)));
      $('three-site').replaceChildren(...window.Site.KINDS.map(([v, name]) => new Option(name, v)));
      $('three-season').replaceChildren(...window.Site.SEASONS.map(([v, name]) => new Option(name, v)));
      makeEdit3d();
      showSite();
      useMaterials();
      refreshInspector();
      draw(); // the coloured furniture pictures can be made now
    },
    design() { state.design = window.Advice.clean(state.design); mountAssist(); },
    picker: projectMaterials,
  };
  const need = (...groups) => Promise.all(groups.map((g) => window.Loader.need(g))).then(() => {
    for (const g of groups) if (!loaded[g]) { loaded[g] = true; SET_UP[g]?.(); }
  });
  /* A button that opens something not yet fetched waits for it, then is pressed again. */
  const OPENS = { 'three-open': ['engine'], 'sel-opening': ['engine'], 'site-open': ['engine'], 'opt-export': ['engine'], 'opt-list': ['engine'],
    'opt-schedule': ['engine'], 'assist-open': ['engine', 'design'], 'three-render': ['engine', 'photo'] };
  document.addEventListener('click', (e) => {
    const button = e.target.closest?.('button');
    const groups = button && (OPENS[button.id] || (button.classList.contains('mat-open') && ['engine', 'picker']));
    if (!groups || groups.every((g) => loaded[g])) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    need(...groups).then(() => button.click(), () => say('That part of the app could not be loaded. Check your connection and try again.'));
  }, true);
  // the 3D engine straight after the first picture of the plan, so that it is there by the time it is wanted
  requestAnimationFrame(() => setTimeout(() => need('engine').catch(() => say('The 3D engine could not be loaded. Check your connection and reload.'))));

  // a copy of the app kept on the device, for when there is no connection (sw.js); only where the site is served securely
  if (location.protocol === 'https:' && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => { /* it works without */ });

  // once for each plan saved before this, now that everything is set up
  if (!state.squared) squareWalls(false);
  if (!state.depths) evenDepths();
  checkLooks();
})();
