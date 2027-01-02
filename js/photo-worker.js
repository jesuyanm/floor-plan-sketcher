/* The photo off the page's own thread: one worker turns the view into a scene and takes one picture, then is shut
   down, which gives back everything it held and leaves nothing running behind. Talks to js/photorender.js.
   A classic worker, so that the app's own scripts can be read into it just as the page reads them. */
let engine = null;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') {
      if (!self.OffscreenCanvas || !navigator.gpu) throw new Error('no WebGPU in a worker');
      importScripts('glass.js', 'matsets.js', 'matlib.js', 'materials.js', 'raytrace.js', 'sun.js', 'sky.js', 'renderscene.js');
      engine = await import('../vendor/photo/photo.js');
      self.postMessage({ type: 'ready' });
      return;
    }
    self.MatLib.setCustom(data.spec.materials); // the project's own materials, which the worker has not seen
    const job = self.RenderScene.photoJob(data.spec);
    let shown = 0, sending = null;
    const frame = (canvas) => createImageBitmap(canvas).then((bitmap) => self.postMessage({ type: 'frame', bitmap }, [bitmap]))
      .catch(() => {}); // a preview that cannot be made (the chip has gone) is only a preview
    const result = await engine.photo(job, {
      tell: (stage, done, facts) => self.postMessage({ type: 'tell', stage, done, facts }),
      show: (from) => { // a few times a second is enough to watch it clear
        if (performance.now() - shown < 300) return;
        shown = performance.now();
        sending = frame(from);
      },
      last: (from) => { sending = frame(from); }, // the finished picture, before the surface is given up
    });
    await sending;
    self.postMessage({ type: 'done', result });
  } catch (error) {
    self.postMessage({ type: 'error', name: error && error.name, message: String((error && error.message) || error) });
  }
};
