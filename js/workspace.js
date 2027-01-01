/* Where the 3D view sits: over the whole screen, beside the plan, under it, or in a window that can be moved
   about. The choice and its size are kept on this device. Nothing here draws: it only places the panel and says
   when the plan has changed, so the 3D view is rebuilt then and at no other time. */
(function (root) {
  'use strict';
  const STORE = 'floorplan.workspace.v1';
  const MODES = ['full', 'side', 'stack', 'float'];
  const LEAST = 260, NARROW = 720;

  const between = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* What was kept, made safe to use. `share` is the part of the screen the 3D view takes when split; the floating
     window is kept as fractions of the screen, so it still fits after turning the device. */
  function clean(data) {
    const d = data && typeof data === 'object' ? data : {};
    const num = (v, lo, hi, or) => (Number.isFinite(v) ? between(v, lo, hi) : or);
    const f = d.float || {};
    return {
      mode: MODES.includes(d.mode) ? d.mode : 'full',
      share: num(d.share, 0.2, 0.75, 0.45),
      float: { x: num(f.x, 0, 1, 0.55), y: num(f.y, 0, 1, 0.5), w: num(f.w, 0.15, 1, 0.42), h: num(f.h, 0.15, 1, 0.44) },
    };
  }

  /* Side by side needs width; on a narrow screen it is stacked instead. */
  const fits = (mode, width) => (mode === 'side' && width < NARROW ? 'stack' : mode);

  /* Where the panel goes, given the window and the drawing area beside or above it. */
  function place(kept, mode, screen, stage, split = Infinity) {
    if (mode === 'side') return { left: stage.right, top: stage.top, width: Math.min(split, screen.width - stage.right), height: stage.height };
    // only as tall as the room made for it: a phone keeps its tools below
    if (mode === 'stack') return { left: stage.left, top: stage.bottom, width: stage.width, height: Math.min(split, screen.height - stage.bottom) };
    const width = between(kept.float.w * screen.width, LEAST, screen.width), height = between(kept.float.h * screen.height, LEAST, screen.height);
    return { left: between(kept.float.x * screen.width, 0, screen.width - width), top: between(kept.float.y * screen.height, 0, screen.height - height), width, height };
  }

  function create({ dialog, stage, select, grip, corner, bar, storage = root.localStorage, onPlaced = () => {}, onRefresh = () => {} }) {
    let kept;
    try { kept = clean(JSON.parse(storage.getItem(STORE))); } catch { kept = clean(null); }
    let moving = false, timer;
    const keep = () => { try { storage.setItem(STORE, JSON.stringify(kept)); } catch { /* no room: the choice is just not remembered */ } };
    const mode = () => fits(kept.mode, root.innerWidth);
    const docked = () => dialog.open && mode() !== 'full';

    function layout() {
      const now = dialog.open ? mode() : 'full';
      for (const m of MODES) dialog.classList.toggle(`at-${m}`, m === now && m !== 'full');
      document.body.classList.toggle('split-side', now === 'side');
      document.body.classList.toggle('split-stack', now === 'stack');
      grip.hidden = now !== 'side' && now !== 'stack';
      corner.hidden = now !== 'float';
      select.value = kept.mode;
      if (now === 'full') {
        for (const p of ['left', 'top', 'width', 'height']) dialog.style.removeProperty(p);
        document.body.style.removeProperty('--split');
      } else {
        const size = now === 'side' ? root.innerWidth : root.innerHeight;
        // on a phone the plan must keep enough height to draw on
        const most = Math.min(size * 0.75, now === 'stack' && root.innerWidth < NARROW ? size * 0.45 : Infinity);
        const split = Math.round(between(kept.share * size, Math.min(LEAST, most), most));
        document.body.style.setProperty('--split', `${split}px`);
        const box = place(kept, now, { width: root.innerWidth, height: root.innerHeight }, stage.getBoundingClientRect(), split);
        for (const p of ['left', 'top', 'width', 'height']) dialog.style.setProperty(p, `${Math.round(box[p])}px`);
      }
      onPlaced();
    }

    /* Open the dialog the way the layout needs: over everything, or beside a plan that stays usable. */
    function show() {
      if (mode() === 'full') dialog.showModal(); else dialog.show();
      layout();
    }

    function setMode(next) {
      kept.mode = MODES.includes(next) ? next : 'full';
      keep();
      if (!dialog.open) return;
      // reopened in the new way; those listening for "closed" must not hear this one
      moving = true;
      dialog.close();
      show();
    }

    // registered before anything else listens, so a change of layout is not taken for closing
    dialog.addEventListener('close', (e) => {
      if (moving) { moving = false; e.stopImmediatePropagation(); return; }
      clearTimeout(timer);
      layout();
    });
    select.addEventListener('change', () => setMode(select.value));
    root.addEventListener('resize', () => { if (dialog.open) layout(); });

    /* Follow a finger or the mouse from a press on `handle`. */
    function drag(handle, move) {
      handle.addEventListener('pointerdown', (down) => {
        if (down.button > 0 || down.target.closest('button, select, input, label') || !docked()) return;
        const start = { x: down.clientX, y: down.clientY, box: dialog.getBoundingClientRect() };
        const track = (e) => { move(e.clientX - start.x, e.clientY - start.y, start.box); layout(); };
        const end = () => {
          handle.removeEventListener('pointermove', track);
          handle.removeEventListener('pointerup', end);
          handle.removeEventListener('pointercancel', end);
          keep();
        };
        handle.setPointerCapture(down.pointerId);
        handle.addEventListener('pointermove', track);
        handle.addEventListener('pointerup', end);
        handle.addEventListener('pointercancel', end);
        down.preventDefault();
      });
    }
    drag(grip, (dx, dy, box) => {
      kept.share = mode() === 'side' ? between((box.width - dx) / root.innerWidth, 0.2, 0.75) : between((box.height - dy) / root.innerHeight, 0.2, 0.75);
    });
    drag(corner, (dx, dy, box) => {
      kept.float.w = between((box.width + dx) / root.innerWidth, 0.15, 1);
      kept.float.h = between((box.height + dy) / root.innerHeight, 0.15, 1);
    });
    drag(bar, (dx, dy, box) => {
      if (mode() !== 'float') return;
      kept.float.x = between((box.left + dx) / root.innerWidth, 0, 1);
      kept.float.y = between((box.top + dy) / root.innerHeight, 0, 1);
    });
    grip.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: 0.03, ArrowUp: 0.03, ArrowRight: -0.03, ArrowDown: -0.03 }[e.key];
      if (!step) return;
      e.preventDefault();
      kept.share = between(kept.share + step, 0.2, 0.75);
      keep();
      layout();
    });

    return {
      show, setMode, docked, mode,
      /* The plan changed: rebuild the view beside it once the changes settle. */
      stale() {
        if (!docked()) return;
        clearTimeout(timer);
        timer = setTimeout(() => { if (docked()) onRefresh(); }, 250);
      },
    };
  }

  const Workspace = { create, clean, place, fits };
  if (typeof module !== 'undefined' && module.exports) module.exports = Workspace;
  else root.Workspace = Workspace;
})(this);
