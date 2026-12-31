/* The photo engine off the page's own thread: one worker takes one picture and is then shut down, which gives back
   everything it held and leaves nothing running behind. Talks to js/photorender.js. */
let engine = null;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === 'start') {
      if (!self.OffscreenCanvas || !navigator.gpu) throw new Error('no WebGPU in a worker');
      engine = await import('../vendor/photo/photo.js');
      self.postMessage({ type: 'ready' });
      return;
    }
    let shown = 0, sending = null;
    const frame = (canvas) => createImageBitmap(canvas).then((bitmap) => self.postMessage({ type: 'frame', bitmap }, [bitmap]))
      .catch(() => {}); // a preview that cannot be made (the chip has gone) is only a preview
    let canvas = null;
    const result = await engine.photo(data.job, {
      tell: (stage, done) => self.postMessage({ type: 'tell', stage, done }),
      show: (from) => { // a few times a second is enough to watch it clear
        canvas = from;
        if (performance.now() - shown < 300) return;
        shown = performance.now();
        sending = frame(from);
      },
      last: (from) => { canvas = from; sending = frame(from); }, // the finished picture, before the surface is given up
    });
    await sending;
    self.postMessage({ type: 'done', result });
  } catch (error) {
    self.postMessage({ type: 'error', name: error && error.name, message: String((error && error.message) || error) });
  }
};
