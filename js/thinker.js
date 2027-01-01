/* Runs a Pipeline job where it will not freeze the page: in a worker, or, where there can be none (a page opened
   from a file, an old browser), here in slices. Only the newest job is answered. */
(function (root) {
  'use strict';
  // what the worker must not load: these need a page
  const PAGE_ONLY = /(^|\/)(fresh|projects|render|export|lineedit|backup|account|session|manage|workspace|access|dxfread|walker3d|lotview|elevation|view3d|raytrace|ai|photo|matpick|studio|photorender|renderinfo|floorpick|matpics|assist|edit3d|thinker|app)\.js(\?|$)/;
  let worker = null, broken = false, busy = false, current = 0, listener = null;

  function start() {
    if (broken || typeof root.Worker !== 'function') return null;
    if (worker) return worker;
    try {
      worker = new root.Worker('js/worker-assist.js');
      worker.onmessage = ({ data }) => { if (listener && data.id === current) listener(data); };
      worker.onerror = (e) => { e.preventDefault(); if (listener) listener({ id: current, error: e.message || 'worker failed' }); };
    } catch { broken = true; worker = null; }
    return worker;
  }
  const stop = () => { if (worker) worker.terminate(); worker = null; busy = false; listener = null; };

  const scripts = () => [...document.scripts].map((s) => s.src).filter((src) => src && /\/js\/[^/]+$/.test(src.split('?')[0]) && !PAGE_ONLY.test(src));

  function here(job, id, progress, done, failed) {
    let work;
    try { work = root.Pipeline.steps(job); } catch (error) { failed(error); return; }
    const slice = () => {
      if (id !== current) return;
      let step;
      try { step = work.next(); } catch (error) { failed(error); return; }
      if (step.done) { done(step.value); return; }
      progress(step.value);
      setTimeout(slice, 30);
    };
    setTimeout(slice, 30);
  }

  function think(job, { progress, done, failed }) {
    // a job still running is for a plan that has since changed: drop it rather than wait for it
    if (busy) stop();
    const id = ++current, w = start();
    const fallback = () => here(job, id, progress, done, failed);
    if (!w) { fallback(); return; }
    busy = true;
    listener = (data) => {
      if (data.progress) { progress(data.progress); return; }
      busy = false;
      if (data.result) { done(data.result); return; }
      console.warn('The background worker could not do this; working on the page instead.', data.error);
      broken = true;
      stop();
      fallback();
    };
    try { w.postMessage({ id, scripts: scripts(), job }); } catch (error) { listener({ error: String(error) }); }
  }

  // load the scripts while the person is still reading the panel
  const warm = () => { const w = !busy && start(); if (w) w.postMessage({ scripts: scripts() }); };

  root.Thinker = { think, warm, stop, cancel: () => { current += 1; if (busy) stop(); }, inBackground: () => !!worker && !broken };
})(this);
