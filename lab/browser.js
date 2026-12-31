/* Chrome on the chosen graphics chip. On a laptop with two, Chrome takes the weak one unless told otherwise.
   PLAYWRIGHT may name where the package is; HEADED=1 shows the window. */
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
module.exports = (gpu = 'nvidia') => chromium.launch({ channel: 'chrome', headless: process.env.HEADED !== '1',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-unsafe-webgpu', '--enable-precise-memory-info', ...(gpu === 'nvidia' ? ['--force_high_performance_gpu'] : [])] });
