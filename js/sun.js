/* Where the sun stands and what light there is, for a place and a clock time: the one description every renderer and
   the site shadows are to read. It knows nothing about the viewer's own location or clock: a project carries its
   place (latitude, longitude, time zone and which way is north), and the date and time are chosen.

     Sun.at({ lat, lon, timeZone }, '2026-06-21', 13.5)   the sun at 1:30 in the afternoon, by that place's clocks
     Sun.environment(place, date, time, { cloud })        the sun and the light: phase, colours and amounts of light

   Solar position follows the NOAA solar calculator (Meeus), good to well under a degree. Amounts of light follow the
   IES clear and overcast daylight formulas; below the horizon they are rounded figures for twilight. */
(function (root) {
  'use strict';

  const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const turn = (d) => ((d % 360) + 360) % 360;

  /* ---------- clock time at the project ---------- */

  const formats = new Map();
  const formatFor = (zone) => {
    if (!formats.has(zone)) {
      let made = null;
      try {
        made = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      } catch { made = null; } // a zone this browser does not know
      formats.set(zone, made);
    }
    return formats.get(zone);
  };

  /* Minutes that `zone`'s clocks are ahead of UTC at an instant, daylight saving included. With no zone, the nearest
     whole hour for the longitude: close, but without daylight saving, and said to be so by `offsetIsGuess`. */
  function offset(zone, utc, lon = 0) {
    const format = zone && formatFor(zone);
    if (!format) return Math.round((lon || 0) / 15) * 60;
    const p = {};
    for (const part of format.formatToParts(new Date(utc))) p[part.type] = +part.value;
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - utc) / 60000);
  }

  /* The instant at which the project's clocks read `time` (hours, 13.5 is half past one) on `date` ('2026-06-21'). */
  function instant(place, date, time) {
    const [y, m, d] = String(date).split('-').map(Number);
    const wall = Date.UTC(y, m - 1, d) + Math.round(time * 60) * 60000;
    let utc = wall - offset(place.timeZone, wall, place.lon) * 60000;
    utc = wall - offset(place.timeZone, utc, place.lon) * 60000; // the second pass settles the days the clocks change
    return utc;
  }

  /* ---------- the sun's position ---------- */

  /* Bearing clockwise from true north and height above the horizon, in degrees, at an instant. `altitude` includes the
     bending of light by the air; `true` does not, and is what sunrise and twilight are defined by. */
  function position(lat, lon, utc) {
    const T = (utc / 86400000 + 2440587.5 - 2451545) / 36525;
    const L = turn(280.46646 + T * (36000.76983 + 0.0003032 * T)), M = rad(357.52911 + T * (35999.05029 - 0.0001537 * T));
    const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    const C = Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M) * (0.019993 - 0.000101 * T) + Math.sin(3 * M) * 0.000289;
    const omega = rad(125.04 - 1934.136 * T), lambda = rad(L + C - 0.00569 - 0.00478 * Math.sin(omega));
    const tilt = rad(23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega));
    const dec = Math.asin(Math.sin(tilt) * Math.sin(lambda));
    const y = Math.tan(tilt / 2) ** 2, L0 = rad(L);
    const equation = 4 * deg(y * Math.sin(2 * L0) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L0) - 0.5 * y * y * Math.sin(4 * L0) - 1.25 * e * e * Math.sin(2 * M));
    const minutes = (((utc % 86400000) + 86400000) % 86400000) / 60000;
    const hour = rad(((((minutes + equation + 4 * lon) % 1440) + 1440) % 1440) / 4 - 180), f = rad(lat);
    const up = deg(Math.asin(clamp(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(hour), -1, 1)));
    const bearing = turn(deg(Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(f) - Math.tan(dec) * Math.cos(f))) + 180);
    const t = Math.tan(rad(up));
    const bent = up > 85 ? 0 : up > 5 ? 58.1 / t - 0.07 / t ** 3 + 0.000086 / t ** 5 : up > -0.575 ? 1735 + up * (-518.2 + up * (103.4 + up * (-12.79 + up * 0.711))) : -20.774 / t;
    return { bearing, altitude: up + bent / 3600, true: up, declination: deg(dec) };
  }

  const at = (place, date, time) => position(place.lat, place.lon || 0, instant(place, date, time));

  /* The clock times of sunrise, sunset and the highest sun on a date, to the minute. `rise` and `set` are null where
     the sun does not cross the horizon that day. */
  function events(place, date) {
    let rise = null, set = null, noon = 0, high = -91, before = at(place, date, 0).true;
    for (let m = 1; m <= 1440; m++) {
      const now = at(place, date, m / 60).true;
      if (before < -0.833 && now >= -0.833 && rise === null) rise = m / 60;
      if (before >= -0.833 && now < -0.833) set = m / 60;
      if (now > high) { high = now; noon = m / 60; }
      before = now;
    }
    return { rise, set, noon, highest: high };
  }

  /* ---------- the light ---------- */

  const phaseOf = (up, morning) => up < -18 ? 'night' : up < -12 ? 'astronomical twilight' : up < -6 ? 'nautical twilight'
    : up < -0.833 ? 'civil twilight' : up < 1 ? (morning ? 'sunrise' : 'sunset') : up < 6 ? 'golden hour' : 'daylight';

  // straight lines between the points of a table of [height of the sun, value]
  const along = (table, x) => {
    if (x <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
      const [x1, y1] = table[i], [x0, y0] = table[i - 1];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return table[table.length - 1][1];
  };

  /* A black body's colour, as linear RGB with its brightest part at 1. */
  function kelvin(k) {
    const t = clamp(k, 1500, 20000) / 100;
    const r = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
    const g = t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * (t - 60) ** -0.0755;
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305;
    const linear = [r, g, b].map((v) => (clamp(v, 0, 255) / 255) ** 2.2), most = Math.max(...linear);
    return linear.map((v) => v / most);
  }

  // the colour of direct sun by its height, and of the light from the rest of a clear sky
  const SUN_K = [[0, 2000], [3, 2900], [6, 3500], [12, 4400], [25, 5100], [45, 5500], [90, 5800]];
  const SKY_K = [[-12, 15000], [-6, 13000], [0, 9000], [8, 10000], [30, 12000], [90, 12000]];
  // light on open ground from the sky below the horizon, as powers of ten of lux: no moon, no town's glow
  const DUSK = [[-18, -3], [-12, -2], [-6, 0.53], [-0.833, 2.65], [0, 2.9]];

  /* `cloud` runs from 0, clear, to 1, overcast. Amounts are in lux: `sunLux` on a surface facing the sun, `skyLux` on
     open level ground from the sky alone. */
  function light(up, cloud = 0) {
    const c = clamp(cloud, 0, 1), s = Math.sin(rad(Math.max(0, up)));
    const air = up > -0.833 ? 1 / (Math.sin(rad(Math.max(up, 0))) + 0.50572 * (Math.max(up, 0) + 6.07995) ** -1.6364) : 0;
    const direct = up > -0.833 ? 128000 * Math.exp(-0.21 * air) * clamp((up + 0.833) / 1.833, 0, 1) : 0;
    const clear = up > 0 ? 800 + 15500 * Math.sqrt(s) : 10 ** along(DUSK, up);
    const overcast = up > 0 ? 300 + 21000 * s : 10 ** along(DUSK, up) * 0.4;
    // thick cloud hides the sun well before the whole sky is covered
    return {
      sunLux: direct * clamp(1 - c * 1.25, 0, 1),
      skyLux: clear + (overcast - clear) * c,
      sunColour: kelvin(along(SUN_K, up)),
      skyColour: kelvin(along(SKY_K, up) + (6500 - along(SKY_K, up)) * c),
    };
  }

  function environment(place, date, time, { cloud = 0 } = {}) {
    if (!place || !Number.isFinite(place.lat)) return null; // no place, no geographic sun
    const utc = instant(place, date, time), sun = position(place.lat, place.lon || 0, utc);
    const morning = position(place.lat, place.lon || 0, utc + 600000).true > sun.true;
    return {
      date, time, utc, offset: offset(place.timeZone, utc, place.lon), offsetIsGuess: !(place.timeZone && formatFor(place.timeZone)),
      bearing: sun.bearing, altitude: sun.altitude, phase: phaseOf(sun.true, morning), cloud: clamp(cloud, 0, 1), ...light(sun.true, cloud),
    };
  }

  /* Toward the sun in the 3D view's space (x as on the plan, y up, z as the plan's downward y), for a plan whose
     north is `north` degrees clockwise from the top of the drawing. */
  function direction(bearing, altitude, north = 0) {
    const a = rad(north + bearing), h = rad(altitude);
    return [Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)];
  }

  /* The same light as colours for a screen: what the live view and the classic renderer shade and paint the sky with.
     `PLAIN` is the views' standing daylight, and full daylight comes out close to it. */
  const PLAIN = { sunTint: [1, 1, 1], fillTint: [1, 1, 1], horizon: [0.8, 0.85, 0.9], zenith: [0.38, 0.57, 0.86], cloud: 0 };
  // [height of the sun, horizon, zenith]
  const PAINTED = [
    [-18, [0.03, 0.04, 0.08], [0.01, 0.015, 0.04]], [-6, [0.36, 0.3, 0.38], [0.1, 0.16, 0.34]], [0, [0.96, 0.64, 0.44], [0.27, 0.4, 0.66]],
    [8, [0.9, 0.82, 0.76], [0.34, 0.51, 0.8]], [30, PLAIN.horizon, PLAIN.zenith],
  ];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  function look(env) {
    const up = env.altitude, warm = kelvin(5500), noon = kelvin(12000);
    const strength = clamp(env.sunLux / 90000, 0, 1) ** 0.4;
    const bright = clamp((Math.log10(Math.max(env.skyLux, 1e-4)) + 0.8) / 5, 0.18, 1);
    const tone = env.skyColour.map((v, i) => 1 + (v / noon[i] - 1) * 0.6);
    const painted = [1, 2].map((part) => {
      const colour = [0, 1, 2].map((i) => along(PAINTED.map((row) => [row[0], row[part][i]]), up));
      const grey = 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2];
      return mix(colour, [grey, grey, grey * 1.02], env.cloud * 0.9);
    });
    return {
      sunTint: env.sunColour.map((v, i) => (v / warm[i]) * strength),
      fillTint: tone.map((v) => v * bright),
      horizon: painted[0], zenith: painted[1], cloud: env.cloud,
    };
  }

  const Sun = { look, PLAIN, offset, instant, position, at, events, environment, light, kelvin, direction };
  root.Sun = Sun;
  if (typeof module !== 'undefined' && module.exports) module.exports = Sun;
})(typeof window === 'undefined' ? globalThis : window);
