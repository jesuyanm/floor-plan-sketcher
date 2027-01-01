/* The panel under a photo that says how it is being made: which renderer, on which graphics processor, at what
   quality and size, how long it has taken, how far it has got and whether a fallback stepped in. */
(function (root) {
  'use strict';
  const MAKERS = { intel: /intel/i, nvidia: /nvidia|geforce/i, amd: /amd|radeon/i, apple: /apple/i, qualcomm: /qualcomm|adreno/i, arm: /mali|arm/i };

  /* A browser's long name for its graphics processor, cut down to what a person would call it. */
  function tidy(name) {
    const angle = /^ANGLE \([^,]*, (.*?)(, [^,]*)?\)$/.exec(name || '');
    return (angle ? angle[1] : name || '').replace(/^ANGLE Metal Renderer: /, '').replace(/ \(0x[0-9a-f]+\)/i, '')
      .replace(/ (Direct3D|vs_|OpenGL).*$/, '').trim();
  }
  /* `gpu` is what WebGPU says (often only the maker and a family name), `webgl` the fuller name WebGL gives. The
     fuller one is used only where both speak of the same maker. */
  function gpuName(gpu, webgl) {
    const long = tidy(webgl), maker = (gpu?.vendor || '').toLowerCase();
    if (long && (!maker || (MAKERS[maker] || new RegExp(maker, 'i')).test(long))) return long;
    if (gpu?.description) return gpu.description;
    const said = [maker && maker[0].toUpperCase() + maker.slice(1), gpu?.architecture].filter(Boolean).join(' ');
    return said || 'Not reported by this browser';
  }

  function clock(seconds) {
    const s = Math.round(seconds);
    return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
  }

  /* Said only where it may help: a Windows computer drawing on Intel's built-in chip may have a second, faster one. */
  function tip(name, agent) {
    return /Windows/.test(agent || '') && /Intel.*(UHD|HD Graphics|Iris)/i.test(name || '')
      ? 'If this computer also has a separate graphics card, Windows can let the browser use it: Settings, System, Display, Graphics, choose your browser, then High performance. Restart the browser afterwards.'
      : '';
  }

  /* The name WebGL gives, asked once. */
  let long;
  function webglName() {
    if (long !== undefined) return long;
    long = '';
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
    if (gl) {
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      long = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    return long;
  }

  const byId = (id) => document.getElementById(id);
  let ticking = 0, started = 0;
  function set(facts) {
    for (const [key, value] of Object.entries(facts)) {
      const cell = byId(`render-info-${key}`);
      if (cell) cell.textContent = value;
    }
    if ('gpu' in facts) {
      const said = tip(facts.gpu, navigator.userAgent);
      byId('render-info-tip').textContent = said;
      byId('render-info-tip').hidden = !said;
    }
  }
  const elapsed = () => (performance.now() - started) / 1000;
  function stop() { clearInterval(ticking); ticking = 0; }
  /* A new picture: every line is written afresh and the clock starts. */
  function start(facts) {
    stop();
    started = performance.now();
    set({ engine: '…', gpu: '…', quality: '…', size: '…', time: '0 s', progress: 'Starting', fallback: 'No', ...facts });
    ticking = setInterval(() => set({ time: clock(elapsed()) }), 500);
  }
  function finish(facts) {
    stop();
    set({ time: clock(elapsed()), ...facts });
  }

  // on a phone the panel would leave no room for the picture, so it starts closed there
  if (root.matchMedia?.('(max-width: 600px)').matches) { const box = byId('render-info'); if (box) box.open = false; }

  root.RenderInfo = { tidy, gpuName, clock, tip, webglName, set, start, finish, stop, elapsed };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RenderInfo;
})(typeof window === 'undefined' ? globalThis : window);
