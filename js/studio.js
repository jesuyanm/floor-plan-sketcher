/* Studio photographs: the view is handed to the studio program on this computer (tools/studio.js), which has
   Blender take it. Nothing leaves the computer. Where the app is not being served by the studio, this is absent. */
(function (root) {
  'use strict';
  const here = () => ['127.0.0.1', 'localhost'].includes(root.location.hostname);
  const ask = async (address, options) => {
    const reply = await fetch(address, options);
    const body = await reply.json().catch(() => ({}));
    if (!reply.ok) throw new Error(body.message || 'The studio did not answer.');
    return body;
  };
  const available = async () => {
    if (!here()) return false;
    try { return !!(await ask('studio/status')).studio; } catch { return false; }
  };

  /* The request the studio reads: the length of the description, the description, then the geometry. */
  function pack(scene, glb, want) {
    const text = new TextEncoder().encode(JSON.stringify({ scene: root.RenderScene.sidecar(scene), want }));
    const head = new DataView(new ArrayBuffer(4));
    head.setUint32(0, text.length, true);
    return new Blob([head.buffer, text, glb], { type: 'application/octet-stream' });
  }

  /* `shot` is what the 3D view hands the tracer. `tell(message)` reports progress. Returns { done, cancel };
     `done` resolves to the picture, or to null if it was cancelled. */
  function photo(shot, { under = [], width, height, want = {} }, tell) {
    let cancelled = false;
    const done = (async () => {
      await null; // the caller has its handle on this job before the first message
      tell('Gathering the house…');
      await new Promise((ok) => setTimeout(ok, 30)); // let the message show before the page is busy
      // with no surroundings there is still ground: without it the lower half of the sky photograph shows, like a lake
      const bare = { colour: [0.42, 0.41, 0.38], stuff: 37, y: -0.05 };
      const scene = root.RenderScene.from(shot, { under, width, height, ground: shot.ground || bare });
      const glb = root.RenderScene.glb(scene, (set, map) => (set === 'foliage' ? (map === 'color' ? '../../assets/pbr/foliage/color.png' : null) : `../../assets/pbr/${set}/${map}.jpg`));
      if (cancelled) return null;
      tell('Sending it to the studio…');
      await ask('studio/render', { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: pack(scene, glb, { ...want, width }) });
      for (;;) {
        if (cancelled) { await ask('studio/cancel', { method: 'POST' }); return null; }
        await new Promise((ok) => setTimeout(ok, 1000));
        const now = await ask('studio/status');
        if (now.state === 'done') break;
        if (now.state !== 'rendering') throw new Error(now.message || 'The picture was stopped.');
        tell(`${now.message} ${now.progress ? `${Math.round(now.progress * 100)}%, ` : ''}${now.seconds} seconds.`);
      }
      const reply = await fetch('studio/picture', { cache: 'no-store' });
      if (!reply.ok) throw new Error('The picture could not be fetched.');
      return createImageBitmap(await reply.blob());
    })();
    return { done, cancel: () => { cancelled = true; } };
  }

  root.Studio = { available, photo, pack };
})(this);
