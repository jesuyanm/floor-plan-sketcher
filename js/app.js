(function () {
  'use strict';
  const G = window.Geo, M = window.Model, R = window.Render, { recognize } = window.Recognizer;
  const $ = (id) => document.getElementById(id);

  const STORE = 'floorplan.v1', MEMORY = 'floorplan.memory.v1';
  const canvas = $('board'), ctx = canvas.getContext('2d'), stage = $('stage');
  const ask = $('ask'), chip = $('chip'), labelForm = $('label-form'), labelInput = $('label-input');
  const inspector = $('inspector');

  const state = { elements: [], units: 'm', showDimensions: true, autocorrect: true };
  const view = { x: 40, y: 40, scale: 60, dpr: 1 };
  const history = { past: [], future: [] };
  let memory = [];
  let tool = 'draw';
  const selected = new Set(); // ids
  let hoverId = null;
  let pending = null;   // a stroke waiting for the user's answer
  let lastGuess = null; // the last auto-correction, so it can be changed
  let action = null;    // current pointer gesture
  let ghost = null;     // raw ink fading out after a correction
  let spaceDown = false;
  const pointers = new Map();

  /* ---------- storage ---------- */

  const isPoint = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  function isElement(e) {
    if (!e || typeof e.id !== 'string' || !(e.type in M.TYPE_NAMES)) return false;
    if (e.type === 'text') return isPoint(e.p) && typeof e.text === 'string';
    if (e.type === 'room' || e.type === 'sketch') return Array.isArray(e.pts) && e.pts.length > 1 && e.pts.every(isPoint);
    if (M.LINEAR.includes(e.type)) return isPoint(e.a) && isPoint(e.b);
    if (e.type === 'curve') return isPoint(e.c) && [e.r, e.start, e.sweep].every(Number.isFinite);
    return isPoint(e.c) && [e.w, e.h, e.angle].every(Number.isFinite) && e.w > 0 && e.h > 0;
  }

  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
      localStorage.setItem(MEMORY, JSON.stringify(memory));
    } catch {
      say('This browser is not saving your plan. Use Save file to keep it.');
    }
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(STORE));
      if (data && Array.isArray(data.elements)) {
        Object.assign(state, data, { elements: data.elements.filter(isElement) });
      }
      const m = JSON.parse(localStorage.getItem(MEMORY));
      if (Array.isArray(m)) memory = m;
    } catch { /* a damaged save starts a blank plan */ }
  }

  /* ---------- history ---------- */

  const snapshot = () => JSON.stringify(state.elements);

  function commit(next) {
    history.past.push(snapshot());
    if (history.past.length > 200) history.past.shift();
    history.future.length = 0;
    state.elements = next;
    changed();
  }

  function stepHistory(from, to) {
    closePopups();
    if (!from.length) return;
    to.push(snapshot());
    state.elements = JSON.parse(from.pop());
    for (const id of selected) if (!byId(id)) selected.delete(id);
    changed();
  }
  const undo = () => stepHistory(history.past, history.future);
  const redo = () => stepHistory(history.future, history.past);

  function changed() {
    $('undo').disabled = !history.past.length;
    $('redo').disabled = !history.future.length;
    $('empty').hidden = state.elements.length > 0 || !!pending;
    save();
    refreshInspector();
    draw();
  }

  const replaceElement = (id, next) => commit(state.elements.map((e) => (e.id === id ? next : e)));
  const byId = (id) => state.elements.find((e) => e.id === id);
  const only = () => (selected.size === 1 ? byId([...selected][0]) : undefined);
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

  function zoomAt(point, factor) {
    const before = toWorld(point);
    view.scale = Math.max(12, Math.min(240, view.scale * factor));
    view.x = point.x - before.x * view.scale;
    view.y = point.y - before.y * view.scale;
    $('zoom-level').textContent = `${Math.round((view.scale / 60) * 100)}%`;
    closeChip();
    placePopups();
    draw();
  }

  function fit() {
    const pts = state.elements.flatMap(M.outline);
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!pts.length) { view.scale = 60; view.x = 40; view.y = 40; }
    else {
      const b = G.bbox(pts);
      view.scale = Math.max(12, Math.min(160, Math.min((w - 100) / (b.w || 1), (h - 140) / (b.h || 1))));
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
    R.drawScene(ctx, state, view, stage.clientWidth, stage.clientHeight);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
    const px = 1 / view.scale;
    const ink = (pts, color, alpha = 1, dash) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = px * 2.5;
      ctx.lineCap = ctx.lineJoin = 'round';
      if (dash) ctx.setLineDash(dash.map((d) => d * px));
      R.path(ctx, pts);
      ctx.stroke();
      ctx.restore();
    };

    const hover = hoverId && byId(hoverId);
    if (hover) R.strokeElement(ctx, hover, tool === 'erase' ? R.DANGER : 'rgba(11, 99, 206, 0.45)', px * 5);
    for (const el of state.elements) if (selected.has(el.id)) R.strokeElement(ctx, el, R.ACCENT, px * 3);
    if (action && action.kind === 'box') {
      const { from, to } = action;
      ink([from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }, from], R.ACCENT, 1, [6, 4]);
    }

    if (action && action.kind === 'stroke') ink(action.pts, R.ACCENT);
    if (pending) {
      ink(pending.raw, R.INK, 0.35);
      const preview = pending.result.candidates[pending.preview].elements;
      for (const e of preview) R.strokeElement(ctx, e, R.ACCENT, px * 2.5);
    }
    if (ghost) {
      const t = Math.max(0, (now - ghost.start) / 450);
      if (t >= 1) ghost = null;
      else { ink(ghost.pts, R.ACCENT, (1 - t) * 0.6); draw(); }
    }
  }

  /* ---------- messages and popups ---------- */

  let sayTimer;
  function say(message) {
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
    return rest.concat(candidate.elements.map((e) => ({ ...e, id: M.uid() })));
  }

  function finishStroke(raw) {
    if (!state.autocorrect) {
      if (G.pathLength(raw) * view.scale < 4) return;
      commit(state.elements.concat({ id: M.uid(), type: 'sketch', label: '', pts: G.simplify(raw, 1 / view.scale) }));
      return;
    }
    const result = recognize(raw, { elements: state.elements, scale: view.scale, memory });
    if (!result) return;
    if (!result.confident) { openQuestion(result, raw); return; }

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
    if (el) openLabel(el, lastGuess.anchor);
  });

  /* "Not that" reopens the question for the last correction. */
  $('chip-change').addEventListener('click', () => {
    const guess = lastGuess;
    closeChip();
    if (!guess || guess.after !== snapshot()) return;
    undo();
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
    note.hidden = !window.AI.enabled();
    if (note.hidden) return;
    note.textContent = 'Asking DeepSeek…';
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 15000);
    try {
      const { index, reason } = await window.AI.opinion({
        state, raw: question.raw, result: question.result, signal: abort.signal,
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
    remember(result.features, candidate.key);
    apply(result, raw, i);
  }

  $('ask-discard').addEventListener('click', closePopups);

  /* ---------- labels ---------- */

  function openLabel(target, anchor) {
    closeChip();
    labelForm.target = target.id || null;
    labelForm.point = target.p || null;
    labelForm.anchor = anchor;
    labelInput.value = target.id ? (target.type === 'text' ? target.text : target.label || '') : '';
    $('label-title').textContent = target.id ? `Name this ${M.TYPE_NAMES[target.type].toLowerCase()}` : 'Add a note here';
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
    } else if (value && !labelForm.target) {
      commit(state.elements.concat({ id: M.uid(), type: 'text', p: labelForm.point, text: value.slice(0, 60) }));
    }
  }

  labelForm.addEventListener('submit', (e) => { e.preventDefault(); submitLabel(); canvas.focus(); });
  $('label-cancel').addEventListener('click', () => { labelForm.hidden = true; });

  /* ---------- selection panel ---------- */

  function refreshInspector() {
    const el = only();
    inspector.hidden = !selected.size;
    if (!selected.size) return;
    const many = !el;
    $('sel-label-row').hidden = many;
    $('sel-many').hidden = !many;
    if (many) {
      $('sel-title').textContent = `${selected.size} items selected`;
      for (const id of ['sel-type-row', 'sel-w-row', 'sel-h-row', 'sel-rotate', 'sel-flip', 'sel-hinge', 'sel-split']) $(id).hidden = true;
      return;
    }
    $('sel-title').textContent = M.TYPE_NAMES[el.type];
    $('sel-label').value = el.type === 'text' ? el.text : el.label || '';

    const typeSelect = $('sel-type');
    typeSelect.value = el.type in M.TYPE_NAMES ? el.type : '';
    $('sel-type-row').hidden = el.type === 'text';

    const linear = M.LINEAR.includes(el.type), boxed = M.BOXED.includes(el.type);
    const factor = state.units === 'ft' ? 1 / 0.3048 : 1;
    $('sel-w-row').hidden = !(linear || boxed);
    $('sel-h-row').hidden = !boxed;
    $('sel-w-name').textContent = `${linear ? 'Length' : 'Width'} (${state.units})`;
    $('sel-h-name').textContent = `Depth (${state.units})`;
    if (linear) $('sel-w').value = (G.dist(el.a, el.b) * factor).toFixed(2);
    if (boxed) {
      $('sel-w').value = (el.w * factor).toFixed(2);
      $('sel-h').value = (el.h * factor).toFixed(2);
    }
    $('sel-rotate').hidden = !boxed;
    $('sel-flip').hidden = el.type !== 'door';
    $('sel-hinge').hidden = el.type !== 'door';
    $('sel-split').hidden = el.type !== 'room';
  }

  function updateSelected(change) {
    const el = only();
    if (!el) return;
    const next = change(el);
    if (next) replaceElement(el.id, next);
  }

  $('sel-label').addEventListener('change', (e) => updateSelected((el) =>
    el.type === 'text' && !e.target.value.trim() ? null : M.applyLabel(el, e.target.value)));

  $('sel-type').addEventListener('change', (e) => {
    updateSelected((el) => {
      const next = M.convert(el, e.target.value);
      if (!next) say('That shape cannot become that type.');
      return next;
    });
    refreshInspector();
  });

  function resizeSelected(key, input) {
    const value = parseFloat(input.value) * (state.units === 'ft' ? 0.3048 : 1);
    if (!(value >= 0.05 && value <= 200)) {
      say('Enter a size between 5 cm and 200 m.');
      refreshInspector();
      return;
    }
    updateSelected((el) => (M.LINEAR.includes(el.type)
      ? { ...el, b: G.add(el.a, G.mul(G.unit(G.sub(el.b, el.a)), value)) }
      : { ...el, [key]: value }));
  }
  $('sel-w').addEventListener('change', (e) => resizeSelected('w', e.target));
  $('sel-h').addEventListener('change', (e) => resizeSelected('h', e.target));
  $('sel-rotate').addEventListener('click', () => updateSelected((el) => ({ ...el, angle: el.angle + Math.PI / 2 })));
  $('sel-flip').addEventListener('click', () => updateSelected((el) => ({ ...el, side: -el.side })));
  $('sel-hinge').addEventListener('click', () => updateSelected((el) => ({ ...el, a: el.b, b: el.a, side: -el.side })));
  $('sel-split').addEventListener('click', () => {
    const room = only();
    if (!room) return;
    const walls = room.pts.map((p, i) => ({ id: M.uid(), type: 'wall', label: '', a: p, b: room.pts[(i + 1) % room.pts.length] }));
    if (room.label) walls.push({ id: M.uid(), type: 'text', p: G.centroid(room.pts), text: room.label });
    selected.clear();
    commit(state.elements.filter((e) => e !== room).concat(walls));
    say('Split into walls. Each one can now be erased on its own.');
  });
  $('sel-delete').addEventListener('click', deleteSelected);

  function deleteSelected() {
    if (!selected.size) return;
    const next = state.elements.filter((e) => !selected.has(e.id));
    selected.clear();
    commit(next);
  }

  /* ---------- pointer input ---------- */

  const hitAt = (world, interior) => M.hitTest(state.elements, world, 10 / view.scale, interior);

  function eraseAt(world) {
    const hit = hitAt(world, false);
    if (!hit) return;
    if (!action.erased) {
      history.past.push(snapshot()); // one drag is one undo step
      history.future.length = 0;
      action.erased = true;
    }
    state.elements = state.elements.filter((e) => e !== hit);
    selected.delete(hit.id);
    hoverId = null;
    changed();
  }

  function startPinch() {
    // a second finger means "move the page", so drop whatever the first one started
    if (action && action.kind === 'move' && action.moved) {
      state.elements = state.elements.map((e) => action.originals.get(e.id) || e);
      history.past.pop();
      changed();
    }
    const [a, b] = [...pointers.values()];
    action = { kind: 'pinch', distance: G.dist(a, b), center: G.mid(a, b) };
  }

  /* Click takes the whole object, including parts touching it. Clicking one part of
     it again picks just that part. Shift adds or removes. Empty space drags a box. */
  function startSelect(hit, world, adding) {
    if (!hit) {
      const keep = adding ? [...selected] : [];
      if (!adding) selected.clear();
      action = { kind: 'box', from: world, to: world, keep };
    } else if (adding) {
      const group = M.groupOf(state.elements, hit);
      const remove = selected.has(hit.id);
      for (const el of group) if (remove) selected.delete(el.id); else selected.add(el.id);
      action = null;
    } else {
      const again = selected.has(hit.id);
      if (!again) select(M.groupOf(state.elements, hit));
      action = {
        kind: 'move', from: world, moved: false, narrow: again && selected.size > 1 ? hit : null,
        originals: new Map(state.elements.filter((el) => selected.has(el.id)).map((el) => [el.id, el])),
      };
    }
    refreshInspector();
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const p = local(e), world = toWorld(p);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    pointers.set(e.pointerId, p);
    if (pointers.size === 2) { startPinch(); draw(); return; }
    if (pointers.size > 2) return;
    submitLabel();
    canvas.focus({ preventScroll: true });

    if (e.button === 1 || e.button === 2 || spaceDown || tool === 'pan') {
      action = { kind: 'pan', last: p };
      return;
    }
    // Drawing again while a question is open keeps the earlier stroke as ink.
    if (pending) answer(pending.result.candidates.findIndex((c) => c.key === 'sketch'));
    labelForm.hidden = true;
    closeChip();

    if (tool === 'draw') {
      action = { kind: 'stroke', pts: [world] };
    } else if (tool === 'erase') {
      action = { kind: 'erase', erased: false };
      eraseAt(world);
    } else if (tool === 'label') {
      const hit = hitAt(world, true);
      action = { kind: 'label', target: hit || { p: world }, at: world };
    } else {
      startSelect(hitAt(world, true), world, e.shiftKey || e.ctrlKey || e.metaKey);
    }
    draw();
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = local(e), world = toWorld(p);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);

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

    if (!action) {
      const hit = tool === 'draw' || tool === 'pan' ? null : hitAt(world, tool !== 'erase');
      const id = hit ? hit.id : null;
      if (id !== hoverId) { hoverId = id; draw(); }
      return;
    }

    if (action.kind === 'stroke') {
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      for (const ev of events.length ? events : [e]) action.pts.push(toWorld(local(ev)));
    } else if (action.kind === 'pan') {
      view.x += p.x - action.last.x;
      view.y += p.y - action.last.y;
      action.last = p;
      placePopups();
    } else if (action.kind === 'box') {
      action.to = world;
      select(M.within(state.elements, action.from, world));
      for (const id of action.keep) selected.add(id);
      refreshInspector();
    } else if (action.kind === 'erase') {
      eraseAt(world);
    } else if (action.kind === 'move') {
      let d = G.sub(world, action.from);
      if (!action.moved && G.len(d) * view.scale < 4) return;
      if (!action.moved) { history.past.push(snapshot()); history.future.length = 0; action.moved = true; }
      d = G.snapPoint(d, 0.1);
      state.elements = state.elements.map((el) =>
        (action.originals.has(el.id) ? M.translate(action.originals.get(el.id), d) : el));
    }
    draw();
  });

  function endPointer(e) {
    if (!pointers.delete(e.pointerId)) return;
    const done = action;
    if (!done) return;
    if (done.kind === 'pinch') { if (!pointers.size) action = null; return; }
    action = null;
    if (e.type !== 'pointercancel') {
      if (done.kind === 'stroke') finishStroke(done.pts);
      if (done.kind === 'label') openLabel(done.target, done.at);
    }
    if (done.kind === 'move' && done.moved) changed();
    else if (done.kind === 'move' && done.narrow && e.type === 'pointerup') {
      select([done.narrow]);
      refreshInspector();
    }
    draw();
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', () => { if (!action && hoverId) { hoverId = null; draw(); } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('dblclick', (e) => {
    if (tool !== 'select') return;
    const world = toWorld(local(e));
    const hit = hitAt(world, true);
    if (hit) openLabel(hit, world);
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAt(local(e), Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });

  /* ---------- tools, keys, menu ---------- */

  const HINTS = {
    draw: 'Draw a line, box, circle or door curve. I will tidy it up.',
    select: 'Click an object, or drag a box around several. Shift-click adds. Click again for one part.',
    erase: 'Click or drag across things to remove them. Undo brings them back.',
    label: 'Click a shape to name it. Words like bed, door or stairs change what it is.',
    pan: 'Drag to move around the page.',
  };

  function setTool(next) {
    submitLabel();
    tool = next;
    hoverId = null;
    if (next !== 'select') selected.clear();
    document.querySelectorAll('[data-tool]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === next)));
    canvas.dataset.cursor = next;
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
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'checkbox';
    if (e.key === 'Escape') {
      closePopups();
      selected.clear();
      refreshInspector();
      $('menu').open = false;
      return;
    }
    if (typing) return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if (key === 'y') { e.preventDefault(); redo(); }
      if (key === 'a') { e.preventDefault(); setTool('select'); select(state.elements); refreshInspector(); }
      return;
    }
    if (pending && /^[1-9]$/.test(key)) { answer(Number(key) - 1); return; }
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SUMMARY') {
      spaceDown = true;
      e.preventDefault();
    }
    const shortcut = { d: 'draw', v: 'select', e: 'erase', l: 'label', h: 'pan' }[key];
    if (shortcut) setTool(shortcut);
    if (key === 'delete' || key === 'backspace') deleteSelected();
  });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceDown = false; });
  window.addEventListener('blur', () => { spaceDown = false; });

  $('opt-auto').addEventListener('change', (e) => { state.autocorrect = e.target.checked; closePopups(); save(); });
  $('opt-dims').addEventListener('change', (e) => { state.showDimensions = e.target.checked; save(); draw(); });
  $('opt-units').addEventListener('change', (e) => { state.units = e.target.value; changed(); });

  $('clear').addEventListener('click', () => {
    $('menu').open = false;
    closePopups();
    if (!state.elements.length) return;
    selected.clear();
    commit([]);
    say('Page cleared. Press Undo to get it back.');
  });

  $('forget').addEventListener('click', () => {
    $('menu').open = false;
    memory = [];
    save();
    say('Forgotten. I will ask again when unsure.');
  });

  function showKeyState() {
    const saved = !!window.AI.getKey();
    $('opt-ai').checked = window.AI.isOn();
    $('ai-status').textContent = !window.AI.isOn() ? 'AI suggestions are off. Nothing is sent.'
      : saved ? 'Using your key.'
        : window.AI.shared() ? 'Using the shared AI.' : 'No key saved.';
    $('ai-remove').hidden = !saved;
  }
  $('opt-ai').addEventListener('change', (e) => { window.AI.setOn(e.target.checked); showKeyState(); });
  $('ai-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = $('ai-key').value.trim();
    if (!/^sk-[A-Za-z0-9_-]{16,}$/.test(value)) {
      $('ai-status').textContent = 'That does not look like a DeepSeek key. They start with sk-.';
      return;
    }
    try { window.AI.setKey(value); } catch { $('ai-status').textContent = 'This browser would not store the key.'; return; }
    $('ai-key').value = '';
    showKeyState();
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

  $('export-png').addEventListener('click', () => {
    $('menu').open = false;
    if (!state.elements.length) { say('Draw something first.'); return; }
    // text sits in screen pixels, so pad generously around the geometry
    const b = G.bbox(state.elements.flatMap(M.outline));
    const scale = Math.min(100, 3000 / (b.w + 2), 3000 / (b.h + 2));
    const width = Math.ceil((b.w + 2) * scale), height = Math.ceil((b.h + 2) * scale);
    const out = document.createElement('canvas');
    out.width = width * 2;
    out.height = height * 2;
    R.drawScene(out.getContext('2d'), state,
      { x: (1 - b.minX) * scale, y: (1 - b.minY) * scale, scale, dpr: 2 }, width, height, { grid: false });
    download('floor-plan.png', out.toDataURL('image/png'));
  });

  $('save-file').addEventListener('click', () => {
    $('menu').open = false;
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    download('floor-plan.json', url);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  $('open-file').addEventListener('click', () => { $('menu').open = false; $('file').click(); });
  $('file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 5e6) throw new Error('too large');
      const data = JSON.parse(await file.text());
      const elements = data.elements.filter(isElement);
      if (!elements.length && data.elements.length) throw new Error('nothing readable');
      closePopups();
      selected.clear();
      commit(elements);
      fit();
    } catch {
      say('That file is not a floor plan saved by this app.');
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (!$('menu').contains(e.target)) $('menu').open = false;
  });

  /* ---------- start ---------- */

  for (const [value, name] of Object.entries(M.TYPE_NAMES)) {
    if (value !== 'text' && value !== 'curve' && value !== 'sketch') $('sel-type').add(new Option(name, value));
  }
  for (const value of ['curve', 'sketch']) {
    const option = new Option(M.TYPE_NAMES[value], value);
    option.disabled = true;
    $('sel-type').add(option);
  }

  load();
  $('opt-auto').checked = state.autocorrect;
  $('opt-dims').checked = state.showDimensions;
  $('opt-units').value = state.units;
  setTool('draw');
  new ResizeObserver(resize).observe(stage);
  resize();
  changed();
})();
