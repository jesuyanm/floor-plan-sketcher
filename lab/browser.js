/* Chrome on the chosen graphics chip. On a laptop with two, Chrome takes the weak one unless told otherwise.
   PLAYWRIGHT may name where the package is; HEADED=1 shows the window. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
/* A Windows graphics setting made for Chrome beats these switches, so the integrated chip is measured in
   Playwright's own Chromium, a separate program. Every result also records the chip it really ran on.
   LAB_BROWSER=chrome or chromium picks the program whatever the chip, to tell a browser's behaviour from a chip's. */
module.exports = (gpu = 'nvidia') => chromium.launch({ ...((process.env.LAB_BROWSER ? process.env.LAB_BROWSER === 'chromium' : gpu === 'intel') ? { executablePath: process.env.CHROMIUM || chromium.executablePath() } : { channel: 'chrome' }),
  headless: process.env.HEADED !== '1',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-unsafe-webgpu', '--enable-precise-memory-info', ...(process.env.CHROME_ARGS || '').split(' ').filter(Boolean), gpu === 'intel' ? '--force_low_power_gpu' : '--force_high_performance_gpu'] });

/* the chip a page really gets, for 'webgl' or 'webgpu' */
module.exports.chip = (page, api) => page.evaluate(async (which) => {
  if (which === 'webgpu') { const a = await navigator.gpu?.requestAdapter(); return a ? `${a.info.vendor} ${a.info.architecture}` : 'none'; }
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
  return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
}, api);
