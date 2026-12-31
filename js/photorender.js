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

  /* `want` is { quality, size, time, lamps, bright, upright, blur, fill }; size 'auto' or a width. */
  function render(shot, { under = [], aspect, want, show, tell }) {
    const stop = new AbortController();
    const done = (async () => {
      await null; // the caller has the job in hand before it is told anything
      tell('Getting the camera ready', 0);
      const info = await supported();
      if (!info) throw new Error('This browser has no WebGPU.');
      const engine = await import(addr('vendor/photo/photo.js'));
      const q = QUALITY[want.quality] || QUALITY.photo;
      const scene = root.RenderScene.from(shot, { under, width: 1920, height: Math.round(1920 / aspect), ground: shot.ground || root.RenderScene.BARE });
      const glb = root.RenderScene.glb(scene, (set, map) => (set === 'foliage' ? (map === 'color' ? addr('assets/pbr/foliage/color.png') : null) : addr(`assets/pbr/${set}/${map}.jpg`)));
      // a chosen size is the longer side too, so that a tall window is not made twice the work
      const widths = (+want.size ? [+want.size] : q.sides).map((side) => Math.round(Math.min(side, info.largestImage) * Math.min(1, aspect)));
      return engine.photo({ glb, side: root.RenderScene.sidecar(scene), sky: addr('assets/hdri/sky.hdr'), weights: addr(`vendor/photo/${want.quality === 'draft' ? 'clean-small' : 'clean'}.tza`),
        widths, aspect, seconds: q.seconds, least: q.least, most: q.most, lamps: want.lamps, skyLux: SKY[want.time] || SKY.day, bright: want.bright, upright: want.upright, blur: want.blur, fill: want.fill !== false },
      { show, tell, signal: stop.signal });
    })();
    return { done, cancel: () => stop.abort() };
  }

  root.PhotoRender = { supported, render, QUALITY };
})(window);
