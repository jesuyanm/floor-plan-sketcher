const test = require('node:test');
const assert = require('node:assert');
const Sun = require('../js/sun.js'), Sky = require('../js/sky.js');

const EDMONTON = { lat: 53.5461, lon: -113.4938, timeZone: 'America/Edmonton' };
const sky = (time, cloud = 0, north = 0) => {
  const env = Sun.environment(EDMONTON, '2025-03-20', time, { cloud });
  return { env, ...Sky.panorama(env, north, 512) };
};
const brightest = (p) => {
  let at = 0, most = 0;
  for (let i = 0; i < p.data.length; i += 4) if (p.data[i + 1] > most) { most = p.data[i + 1]; at = i / 4; }
  const lon = (((at % p.width) + 0.5) / p.width - 0.5) * 2 * Math.PI, lat = Math.PI / 2 - ((Math.floor(at / p.width) + 0.5) * Math.PI) / p.height;
  return { most, dir: [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)] };
};
const angle = (a, b) => (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI;

test('the light on open ground is what the sun and sky are said to give', () => {
  for (const [time, cloud] of [[13.75, 0], [13.75, 1], [19.25, 0], [20.15, 0], [1, 0]]) {
    const p = sky(time, cloud);
    const want = p.env.skyLux + p.env.sunLux * Math.max(0, Math.sin((p.env.altitude * Math.PI) / 180));
    assert.ok(Math.abs(p.lux - want) <= want * 0.06, `${time} cloud ${cloud}: ${p.lux} for ${want}`);
    assert.ok(p.data.every((v) => Number.isFinite(v) && v >= 0));
  }
});

test('the one sun stands where the calculation says, turned by the plan\'s north', () => {
  for (const north of [0, 90, 215]) {
    const p = sky(10, 0, north), found = brightest(p);
    assert.ok(angle(found.dir, Sun.direction(p.env.bearing, p.env.altitude, north)) < 1.2, `north ${north}`);
    assert.ok(found.most > 1e7, 'a sun far brighter than the sky round it');
  }
});

test('no sun in the picture when it is down or hidden by cloud', () => {
  assert.ok(brightest(sky(20.15)).most < 1e4);
  assert.ok(brightest(sky(13.75, 1)).most < 5e4);
});

test('a clear noon sky is blue and an overcast one grey', () => {
  const up = (p) => { const at = 20 * p.width * 4; return p.data[at + 2] / p.data[at]; };
  assert.ok(up(sky(13.75)) > 1.4);
  assert.ok(Math.abs(up(sky(13.75, 1)) - 1) < 0.15);
});
