const test = require('node:test');
const assert = require('node:assert');
const Sun = require('../js/sun.js');

const EDMONTON = { lat: 53.5461, lon: -113.4938, timeZone: 'America/Edmonton' };
const near = (value, want, within, what) => assert.ok(Math.abs(value - want) <= within, `${what}: ${value}, expected ${want}`);

test('the project\'s clocks include daylight saving, whatever the viewer\'s own zone is', () => {
  assert.strictEqual(Sun.offset(EDMONTON.timeZone, Date.UTC(2025, 0, 15)), -420);
  assert.strictEqual(Sun.offset(EDMONTON.timeZone, Date.UTC(2025, 6, 15)), -360);
  assert.strictEqual(Sun.instant(EDMONTON, '2025-06-21', 13.5), Date.UTC(2025, 5, 21, 19, 30));
  assert.strictEqual(Sun.instant(EDMONTON, '2025-12-21', 13.5), Date.UTC(2025, 11, 21, 20, 30));
  // the night the clocks go forward: the times either side are still right
  assert.strictEqual(Sun.instant(EDMONTON, '2025-03-09', 12), Date.UTC(2025, 2, 9, 18));
});

test('sunrise, sunset and the noon sun at Edmonton match the published times', () => {
  const june = Sun.events(EDMONTON, '2025-06-21'), december = Sun.events(EDMONTON, '2025-12-21');
  near(june.rise, 5 + 4 / 60, 0.08, 'June sunrise');
  near(june.set, 22 + 7 / 60, 0.08, 'June sunset');
  near(december.rise, 8 + 48 / 60, 0.08, 'December sunrise');
  near(december.set, 16 + 16 / 60, 0.08, 'December sunset');
  near(june.highest, 90 - 53.5461 + 23.44, 0.2, 'June noon height');
  near(december.highest, 90 - 53.5461 - 23.44, 0.2, 'December noon height');
  near(Sun.at(EDMONTON, '2025-06-21', june.noon).bearing, 180, 1, 'the noon sun is due south');
});

test('the sun is on the right side of the sky north and south of the equator', () => {
  const morning = Sun.at(EDMONTON, '2025-03-20', 8);
  assert.ok(morning.bearing > 80 && morning.bearing < 120, `eastern in the morning: ${morning.bearing}`);
  const sydney = { lat: -33.87, lon: 151.21, timeZone: 'Australia/Sydney' };
  const noon = Sun.at(sydney, '2025-06-21', Sun.events(sydney, '2025-06-21').noon);
  near(((noon.bearing + 180) % 360) - 180, 0, 1, 'northern at noon in Sydney');
});

test('each part of the day has its own light', () => {
  const at = (time, cloud) => Sun.environment(EDMONTON, '2025-03-20', time, { cloud });
  const noon = at(13.75), golden = at(19.25), dusk = at(20.15), night = at(1);
  assert.deepStrictEqual([noon.phase, golden.phase, dusk.phase, night.phase], ['daylight', 'golden hour', 'civil twilight', 'night']);
  assert.ok(noon.sunLux > golden.sunLux && golden.sunLux > 0 && dusk.sunLux === 0 && night.sunLux === 0);
  assert.ok(noon.skyLux > golden.skyLux && golden.skyLux > dusk.skyLux && dusk.skyLux > night.skyLux);
  assert.ok(golden.sunColour[2] < noon.sunColour[2], 'a low sun is warmer');
  assert.ok(dusk.skyColour[2] > dusk.skyColour[0], 'twilight is blue');
});

test('cloud takes away the direct sun and greys the sky', () => {
  const clear = Sun.environment(EDMONTON, '2025-06-21', 13.5), overcast = Sun.environment(EDMONTON, '2025-06-21', 13.5, { cloud: 1 });
  assert.strictEqual(overcast.sunLux, 0);
  assert.ok(clear.sunLux > 80000);
  assert.ok(overcast.skyColour[0] > clear.skyColour[0]);
});

test('a project with no place has no geographic sun, and one with no zone says its clock is a guess', () => {
  assert.strictEqual(Sun.environment({ lat: null }, '2025-06-21', 12), null);
  const guess = Sun.environment({ lat: 53.5, lon: -113.5, timeZone: '' }, '2025-06-21', 12);
  assert.strictEqual(guess.offset, -480);
  assert.strictEqual(guess.offsetIsGuess, true);
});

test('north turns the sun on the drawing', () => {
  const [x, y, z] = Sun.direction(180, 0, 0);
  near(x, 0, 1e-9, 'south x'); near(y, 0, 1e-9, 'level'); near(z, 1, 1e-9, 'south is down the drawing');
  near(Sun.direction(180, 0, 90)[0], -1, 1e-9, 'with north to the right, south is to the left');
});
