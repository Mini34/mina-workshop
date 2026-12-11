import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beaconOn, torontoSky } from '../assets/js/sky-time.js';

const near = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} not near ${expected}`);

test('formats Toronto local clock in 12-hour form across EST and EDT', () => {
  assert.equal(torontoSky(new Date('2026-01-15T23:07:00Z')).clock, '6:07 PM');
  assert.equal(torontoSky(new Date('2026-07-15T22:07:00Z')).clock, '6:07 PM');
  assert.equal(torontoSky(new Date('2026-01-15T05:04:00Z')).clock, '12:04 AM');
});

test('darkness varies continuously from daytime to nighttime by season', () => {
  const winterNoon = torontoSky(new Date('2026-01-15T17:30:00Z')).darkness;
  const winterNight = torontoSky(new Date('2026-01-15T05:30:00Z')).darkness;
  const summerNoon = torontoSky(new Date('2026-07-15T16:30:00Z')).darkness;
  const summerNight = torontoSky(new Date('2026-07-15T04:30:00Z')).darkness;
  near(winterNoon, 0);
  near(summerNoon, 0);
  near(winterNight, 1);
  near(summerNight, 1);
  assert.ok(torontoSky(new Date('2026-01-15T22:00:00Z')).darkness > torontoSky(new Date('2026-07-15T22:00:00Z')).darkness);
  const twilight = torontoSky(new Date('2026-06-21T09:35:00Z')).darkness;
  // 20:00 local time in June is still daylight in Toronto.
  near(torontoSky(new Date('2026-06-22T00:00:00Z')).darkness, 0);
  assert.ok(twilight > 0 && twilight < 1, `expected twilight interpolation, got ${twilight}`);
});

test('beacon sends MINA with correct dot, dash, letter gaps, and cycle rest', () => {
  const unit = 0.3;
  const bits = (time) => beaconOn(time);
  // M: two dashes separated by one unit; then a three-unit letter gap.
  assert.equal(bits(0), true);
  assert.equal(bits(0.89), true);
  assert.equal(bits(0.9), false);
  assert.equal(bits(1.19), false);
  assert.equal(bits(1.2), true);
  assert.equal(bits(2.09), true);
  assert.equal(bits(2.1), false);
  assert.equal(bits(2.99), false);
  assert.equal(bits(10 * unit), true); // I starts with a dot
  assert.equal(bits(3.3), false);
  assert.equal(bits(3.6), true);
  assert.equal(bits(3.9), false); // three-unit letter gap
  assert.equal(bits(4.8), true); // N starts with a dash
  assert.equal(bits(5.7), false);
  assert.equal(bits(6), true); // N's dot
  assert.equal(bits(6.3), false);
  assert.equal(bits(7.2), true); // A starts with a dot
  assert.equal(bits(7.5), false);
  assert.equal(bits(7.8), true); // A's dash
  assert.equal(bits(9), false); // cycle rest
  assert.equal(bits(10.8), true); // next MINA cycle
  assert.equal(bits(-10.5), true); // stable for negative elapsed time too
  assert.equal(bits(Number.NaN), false);
  assert.equal(unit, 0.3);
});
