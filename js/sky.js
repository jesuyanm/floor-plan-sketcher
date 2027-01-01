/* A sky worked out from the sun (js/sun.js), as one all-round picture that every renderer can be lit by. It holds
   exactly one sun, its own, so nothing else should add one; a photographed sky with a sun in it is not mixed with
   this. Clear sky by the CIE standard clear sky, overcast by the CIE overcast sky, mixed by the cloud.

     Sky.panorama(environment, north, width)
       -> { width, height, data, lux }   linear RGBA floats, top row first, brightness in cd/m2; `lux` is what falls
          on open level ground from all of it together

   Directions follow the 3D view: x as on the plan, y up, z as the plan's downward y; and three.js's way of laying an
   all-round picture, u = atan2(z, x) / 2pi + 0.5. */
(function (root) {
  'use strict';
  const Sun = typeof module !== 'undefined' && module.exports ? require('./sun.js') : root.Sun;

  const SUN_RADIUS = (0.6 * Math.PI) / 180; // twice the real sun, so that it covers a few points of the picture
  const GROUND = [0.2, 0.19, 0.17];          // what the land throws back, as a share of the light on it
  const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const unitLuma = (c) => c.map((v) => v / luma(c)); // the colour at a brightness of one
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function panorama(env, north = 0, width = 1024) {
    const height = width >> 1, data = new Float32Array(width * height * 4);
    const toward = Sun.direction(env.bearing, env.altitude, north), cloud = env.cloud;
    // the clear sky's pattern follows the sun down to the horizon and, as a glow, a little below it
    const lifted = Sun.direction(env.bearing, clamp(env.altitude, 0, 90), north), zenith = Math.acos(lifted[1]);
    const spread = (gamma) => 1 + 10 * (Math.exp(-3 * gamma) - Math.exp((-3 * Math.PI) / 2)) + 0.45 * Math.cos(gamma) ** 2;
    const near = clamp(1 + env.altitude / 12, 0, 1); // the glow round the sun fades out through twilight
    const clearAt = (d) => {
      const gamma = Math.acos(clamp(d[0] * lifted[0] + d[1] * lifted[1] + d[2] * lifted[2], -1, 1));
      const rise = (1 - Math.exp(-0.32 / Math.max(d[1], 0.01))) / (1 - Math.exp(-0.32));
      return rise * (1 + (spread(gamma) / spread(zenith) - 1) * near);
    };
    const overcastAt = (d) => (1 + 2 * d[1]) / 3;
    const dLon = (2 * Math.PI) / width, dLat = Math.PI / height;
    const rows = [], cols = [];
    for (let j = 0; j < height; j++) {
      const lat = Math.PI / 2 - (j + 0.5) * dLat;
      rows.push({ y: Math.sin(lat), c: Math.cos(lat), solid: Math.cos(lat) * dLat * dLon });
    }
    for (let i = 0; i < width; i++) {
      const lon = ((i + 0.5) / width - 0.5) * 2 * Math.PI;
      cols.push([Math.cos(lon), Math.sin(lon)]);
    }

    // how much light on the ground each pattern gives at a brightness of one, so each can be scaled to the lux wanted
    let clear = 0, overcast = 0;
    const d = [0, 0, 0];
    for (let j = 0; j < height; j++) {
      const row = rows[j];
      if (row.y <= 0) break;
      for (let i = 0; i < width; i++) {
        d[0] = row.c * cols[i][0]; d[1] = row.y; d[2] = row.c * cols[i][1];
        clear += clearAt(d) * row.y * row.solid;
        overcast += overcastAt(d) * row.y * row.solid;
      }
    }
    const blue = unitLuma(env.skyColour), grey = unitLuma(Sun.kelvin(6500));
    const clearScale = (env.skyLux * (1 - cloud)) / clear, overScale = (env.skyLux * cloud) / overcast;
    // toward the sun at the horizon the sky takes the low sun's warmth
    const warm = unitLuma(env.sunColour), low = clamp(1 - env.altitude / 15, 0, 1) * near;

    // the sun: which points of the picture it covers, and their share of the sky, so its light comes out exact
    const disc = [];
    let face = 0;
    if (env.sunLux > 0) {
      const reach = Math.cos(SUN_RADIUS);
      for (let j = 0; j < height; j++) {
        const row = rows[j];
        if (Math.abs(Math.asin(row.y) - Math.asin(toward[1])) > SUN_RADIUS) continue;
        for (let i = 0; i < width; i++) {
          if (row.c * cols[i][0] * toward[0] + row.y * toward[1] + row.c * cols[i][1] * toward[2] < reach) continue;
          disc.push((j * width + i) * 4);
          face += row.solid;
        }
      }
    }

    let lux = 0;
    for (let j = 0; j < height; j++) {
      const row = rows[j];
      if (row.y <= 0) break;
      for (let i = 0; i < width; i++) {
        d[0] = row.c * cols[i][0]; d[1] = row.y; d[2] = row.c * cols[i][1];
        const a = clearAt(d) * clearScale, b = overcastAt(d) * overScale, at = (j * width + i) * 4;
        const beside = Math.max(0, (d[0] * lifted[0] + d[2] * lifted[2]) / Math.max(row.c * Math.hypot(lifted[0], lifted[2]), 1e-6));
        const glow = low * beside ** 2 * (1 - row.y) ** 3;
        for (let k = 0; k < 3; k++) data[at + k] = a * (blue[k] * (1 - glow) + warm[k] * glow) + b * grey[k];
        data[at + 3] = 1;
        lux += luma([data[at], data[at + 1], data[at + 2]]) * row.y * row.solid;
      }
    }
    if (face > 0) {
      const sun = unitLuma(env.sunColour), bright = env.sunLux / face;
      for (const at of disc) for (let k = 0; k < 3; k++) data[at + k] += sun[k] * bright;
      lux += env.sunLux * Math.max(0, toward[1]);
    }
    // the land below the horizon, lit by everything above it
    const land = GROUND.map((v) => (v * lux) / Math.PI);
    for (let j = 0; j < height; j++) {
      if (rows[j].y > 0) continue;
      for (let i = 0; i < width; i++) {
        const at = (j * width + i) * 4;
        data[at] = land[0]; data[at + 1] = land[1]; data[at + 2] = land[2]; data[at + 3] = 1;
      }
    }
    return { width, height, data, lux };
  }

  const Sky = { panorama, SUN_RADIUS };
  root.Sky = Sky;
  if (typeof module !== 'undefined' && module.exports) module.exports = Sky;
})(typeof window === 'undefined' ? globalThis : window);
