/* The photograph in the app: chooses settings to suit the device, hands the view to the photo engine
   (vendor/photo, fetched on first use) and says how far it has got. Nothing leaves the device and nothing has to
   be installed. Where the browser has no WebGPU, the app uses its classic tracer instead. */
(function (root) {
  'use strict';
  /* the lux the sky throws on open ground at each time, as the studio program has it */
  const SKY = { morning: 2500, day: 4000, evening: 900, night: 4 };
  /* how long to spend, how many samples are enough and too few, and the sizes to try for, each the picture's longer side */
  const QUALITY = {
    // Auto holds to the Photo bar (32 passes) and takes the largest size that reaches it in Photo's time, so a fast
    // chip gets a bigger picture and a slow one a smaller. Only a chip too slow even at the smallest size settles
    // for fewer passes, never under `floor`.
    auto: { seconds: 75, least: 32, floor: 16, most: 128, sides: [2560, 1920, 1280, 960] },
    draft: { seconds: 10, least: 8, most: 32, sides: [1280, 960, 640] },
    photo: { seconds: 75, least: 32, most: 128, sides: [1920, 1280, 960] },
    best: { seconds: 420, least: 96, most: 640, sides: [2560, 1920, 1280] },
  };
  /* What is asked of a smaller machine. A browser does not say how much graphics memory there is, so this goes by what
     it does say: a tablet or phone, little memory, or a chip that takes only small buffers. These limits are estimates,
     not yet checked on the devices they are for. `triangles` is the most the scene may hold before the photo renderer
     is not tried at all, `side` the longest side of a picture. */
  const SMALL = { small: true, side: { auto: 1280, draft: 960, photo: 1280, best: 1920 }, triangles: 900000 };
  const ORDINARY = { small: false, side: { auto: 2560, draft: 1280, photo: 1920, best: 2560 }, triangles: 3000000 };
  function limits(device) {
    const touch = device.touch > 1 && /iPad|iPhone|Macintosh|Android/.test(device.agent || ''); // an iPad calls itself a Mac
    const little = device.memory > 0 && device.memory <= 4; // Chrome reports 0.25 to 8, others nothing
    const narrow = device.buffer > 0 && device.buffer < 256 * 2 ** 20;
    return touch || little || narrow ? SMALL : ORDINARY;
  }
  /* the sizes to try, largest first: the quality's own, or the chosen one, none over what suits the machine */
  function sides(quality, chosen, fit) {
    const most = +chosen ? Math.min(+chosen, fit.side.best) : fit.side[quality];
    const list = +chosen ? [most] : QUALITY[quality].sides.map((s) => Math.min(s, most));
    return [...new Set(list)];
  }
  const addr = (file) => new URL(file, document.baseURI).href;
  let found = null;

  /* What the graphics chip can do, asked of the chip itself. Null where the new renderer cannot run. */
  function supported() {
    if (!found) {
      found = (async () => {
        if (!navigator.gpu) return null;
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
        if (!adapter || adapter.isFallbackAdapter || (adapter.info && adapter.info.isFallbackAdapter)) return null;
        const said = adapter.info || {};
        return { largestImage: adapter.limits.maxTextureDimension2D,
          gpu: { vendor: said.vendor || '', architecture: said.architecture || '', description: said.description || '' },
          device: { memory: navigator.deviceMemory || 0, touch: navigator.maxTouchPoints || 0, agent: navigator.userAgent, buffer: adapter.limits.maxStorageBufferBindingSize || 0 } };
      })().catch(() => null);
    }
    return found;
  }

  /* Intel's built-in graphics keeps about this much of every photo until the browser is quit: measured, and the cause
     is not known (lab/RENDERER_V1.md). Reloading and closing the tab do not give it back; the classic renderer does
     not grow. So after as many photos as fit in what the computer can spare, the classic one is offered in its place.
     The browser does not say how much graphics memory there is, only the computer's memory, up to 8 GB. Other chips
     showed no such growth or have not been measured, and are not limited. */
  const KEPT_MB = 23;
  function allowance({ gpu, device }) {
    if ((gpu.vendor || '').toLowerCase() !== 'intel') return Infinity;
    const gb = device.memory || 8; // browsers that do not say are desktop ones
    return Math.floor((gb >= 8 ? 1000 : gb >= 4 ? 500 : 250) / KEPT_MB);
  }
  /* Counted in cookies that end when the browser is quit, which is when the memory comes back. */
  const noted = (name) => Number(new RegExp(`(?:^|; )${name}=(\\d+)`).exec(root.document?.cookie || '')?.[1] || 0);
  const note = (name, value) => { if (root.document) root.document.cookie = `${name}=${value}; SameSite=Strict`; };
  const heldBack = (info) => !noted('floorplan-photos-anyway') && noted('floorplan-photos') >= allowance(info);
  const takeAnyway = () => note('floorplan-photos-anyway', 1);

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
        else if (data.type === 'tell') tell(data.stage, data.done, data.facts);
        else if (data.type === 'frame') { show(data.bitmap); data.bitmap.close(); }
        else if (data.type === 'done') end(ok, data.result);
        else if (!ready) end(ok, null);
        else end(no, data.name === 'AbortError' ? new DOMException(data.message, 'AbortError') : new Error(data.message));
      };
      worker.postMessage({ type: 'start' });
    });
  }

  /* `want` is { quality (auto, draft, photo or best), size, time, lamps, bright, upright, blur, fill }; size 'auto' or a width. */
  function render(shot, { under = [], aspect, want, show, tell }) {
    const stop = new AbortController();
    const done = (async () => {
      await null; // the caller has the job in hand before it is told anything
      tell('Getting the camera ready', 0);
      const info = await supported();
      if (!info) throw new Error('This browser has no WebGPU.');
      const quality = QUALITY[want.quality] ? want.quality : 'auto', q = QUALITY[quality], fit = limits(info.device);
      const triangles = [...shot.lists, shot.clear || []].reduce((n, list) => n + list.length / 30, 0);
      if (triangles > fit.triangles) throw Object.assign(new Error('This view holds more than the photo renderer can safely take on this device.'), { tooLarge: true });
      // a chosen size is the longer side too, so that a tall window is not made twice the work
      const widths = sides(quality, want.size, fit).map((side) => Math.round(Math.min(side, info.largestImage) * Math.min(1, aspect)));
      note('floorplan-photos', noted('floorplan-photos') + 1);
      // plain data only: the worker makes the scene from it, so the page is not held up
      const spec = { shot: { lists: shot.lists, clear: shot.clear, lamps: shot.lamps, eye: shot.eye, right: shot.right, up: shot.up, back: shot.back, fov: shot.fov, sun: shot.sun, standing: shot.standing, ground: shot.ground, day: shot.day },
        under, aspect, base: document.baseURI, materials: root.MatLib ? root.MatLib.customs() : [],
        rest: { sky: addr('assets/hdri/sky.hdr'), weights: addr(`vendor/photo/${want.quality === 'draft' ? 'clean-small' : 'clean'}.tza`), widths, seconds: q.seconds, least: q.least, floor: q.floor || q.least, most: q.most,
          lamps: want.lamps, skyLux: SKY[want.time] || SKY.day, bright: want.bright, upright: want.upright, blur: want.blur, fill: want.fill !== false } };
      // building the scene and cleaning come on top of the painting time, and a slow chip needs much longer for them
      const made = await apart(spec, { show, tell, signal: stop.signal }, (q.seconds * 3 + 240) * 1000);
      const told = (result) => ({ ...result, quality, limited: fit.small });
      if (made) return told(made);
      const engine = await import(addr('vendor/photo/photo.js'));
      return told(await engine.photo(root.RenderScene.photoJob(spec), { show, tell, signal: stop.signal }));
    })();
    return { done, cancel: () => stop.abort() };
  }

  root.PhotoRender = { supported, render, QUALITY, limits, sides, allowance, heldBack, takeAnyway };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PhotoRender;
})(typeof window === 'undefined' ? globalThis : window);
