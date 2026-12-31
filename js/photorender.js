/* The photograph in the app: chooses settings to suit the device, hands the view to the photo engine
   (vendor/photo, fetched on first use) and says how far it has got. Nothing leaves the device and nothing has to
   be installed. Where the browser has no WebGPU, the app uses its classic tracer instead. */
(function (root) {
  'use strict';
  /* the lux the sky throws on open ground at each time, as the studio program has it */
  const SKY = { morning: 2500, day: 4000, evening: 900, night: 4 };
  /* how long to spend, how many samples are enough and too few, and the sizes to try for, each the picture's longer side */
  const QUALITY = {
    draft: { seconds: 10, least: 8, most: 32, sides: [1280, 960, 640] },
    photo: { seconds: 75, least: 32, most: 128, sides: [1920, 1280, 960] },
    best: { seconds: 420, least: 96, most: 640, sides: [2560, 1920, 1280] },
  };
  const addr = (file) => new URL(file, document.baseURI).href;
  let found = null;

  /* What the graphics chip can do, asked of the chip itself. Null where the new renderer cannot run. */
  function supported() {
    if (!found) {
      found = (async () => {
        if (!navigator.gpu) return null;
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter || adapter.isFallbackAdapter || (adapter.info && adapter.info.isFallbackAdapter)) return null;
        return { largestImage: adapter.limits.maxTextureDimension2D };
      })().catch(() => null);
    }
    return found;
  }

  /* A picture taken in a worker of its own (js/photo-worker.js), which is shut down afterwards: the page stays free to
     use, a picture given up stops at once, and what it held is given back. Null where a worker cannot do it, so that
     the page does it itself. */
  function apart(spec, { show, tell, signal }, limit) {
    return new Promise((ok, no) => {
      let worker = null, ready = false, watch = 0;
      const end = (how, value) => {
        clearTimeout(watch);
        signal.removeEventListener('abort', abort);
        worker.terminate();
        how(value);
      };
      const abort = () => end(no, new DOMException('Cancelled', 'AbortError'));
      try { worker = new Worker(addr('js/photo-worker.js')); } catch { ok(null); return; }
      signal.addEventListener('abort', abort);
      watch = setTimeout(() => end(no, new Error('the picture took far longer than it should')), limit);
      worker.onerror = (e) => (ready ? end(no, new Error(e.message || 'the photo worker stopped')) : end(ok, null));
      worker.onmessage = ({ data }) => {
        if (data.type === 'ready') {
          ready = true;
          try { worker.postMessage({ type: 'job', spec }); } catch { end(ok, null); } // something in it cannot be copied
        }
        else if (data.type === 'tell') tell(data.stage, data.done);
        else if (data.type === 'frame') { show(data.bitmap); data.bitmap.close(); }
        else if (data.type === 'done') end(ok, data.result);
        else if (!ready) end(ok, null);
        else end(no, data.name === 'AbortError' ? new DOMException(data.message, 'AbortError') : new Error(data.message));
      };
      worker.postMessage({ type: 'start' });
    });
  }

  /* `want` is { quality, size, time, lamps, bright, upright, blur, fill }; size 'auto' or a width. */
  function render(shot, { under = [], aspect, want, show, tell }) {
    const stop = new AbortController();
    const done = (async () => {
      await null; // the caller has the job in hand before it is told anything
      tell('Getting the camera ready', 0);
      const info = await supported();
      if (!info) throw new Error('This browser has no WebGPU.');
      const q = QUALITY[want.quality] || QUALITY.photo;
      // a chosen size is the longer side too, so that a tall window is not made twice the work
      const widths = (+want.size ? [+want.size] : q.sides).map((side) => Math.round(Math.min(side, info.largestImage) * Math.min(1, aspect)));
      // plain data only: the worker makes the scene from it, so the page is not held up
      const spec = { shot: { lists: shot.lists, clear: shot.clear, lamps: shot.lamps, eye: shot.eye, right: shot.right, up: shot.up, back: shot.back, fov: shot.fov, sun: shot.sun, standing: shot.standing, ground: shot.ground },
        under, aspect, base: document.baseURI,
        rest: { sky: addr('assets/hdri/sky.hdr'), weights: addr(`vendor/photo/${want.quality === 'draft' ? 'clean-small' : 'clean'}.tza`), widths, seconds: q.seconds, least: q.least, most: q.most,
          lamps: want.lamps, skyLux: SKY[want.time] || SKY.day, bright: want.bright, upright: want.upright, blur: want.blur, fill: want.fill !== false } };
      // building the scene and cleaning come on top of the painting time, and a slow chip needs much longer for them
      const made = await apart(spec, { show, tell, signal: stop.signal }, (q.seconds * 3 + 240) * 1000);
      if (made) return made;
      const engine = await import(addr('vendor/photo/photo.js'));
      return engine.photo(root.RenderScene.photoJob(spec), { show, tell, signal: stop.signal });
    })();
    return { done, cancel: () => stop.abort() };
  }

  root.PhotoRender = { supported, render, QUALITY };
})(window);
