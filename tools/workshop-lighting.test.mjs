import test from 'node:test';
import assert from 'node:assert/strict';
import { workshopLighting, lightingKey } from '../assets/js/workshop-lighting.js';

const noon = new Date('2026-01-05T17:00:00Z');
const midnight = new Date('2026-01-05T05:00:00Z');

function tabs() {
  const shared = new Map();
  const host = { localStorage: {
    getItem: key => shared.get(key),
    setItem: (key, value) => shared.set(key, value),
  }};
  return { first: workshopLighting(host), second: workshopLighting(host), host, shared };
}

test('automatic lighting follows Toronto time until an explicit choice', () => {
  const { first } = tabs();
  assert.equal(first.current(noon).darkness, 0);
  assert.equal(first.current(midnight).darkness, 1);
  first.select(false);
  assert.equal(first.current(midnight).darkness, 0);
  assert.equal(first.current(midnight).mode, 'day');
});

test('night and day survive a new tab, a return from history and a preference change in another tab', () => {
  const { first, second, host, shared } = tabs();
  first.select(true);
  assert.equal(workshopLighting(host).current(noon).darkness, 1);
  second.sync();
  assert.equal(second.current(noon).mode, 'night');
  second.select(false);
  first.sync();
  assert.equal(first.current(midnight).darkness, 0);
  assert.equal(workshopLighting(host).current(midnight).mode, 'day');
  shared.delete(lightingKey);
  first.sync();
  assert.equal(first.current(midnight).mode, undefined);
  assert.equal(first.current(midnight).darkness, 1);
});

test('blocked or full storage never undoes the in-page lighting choice on return', () => {
  for (const host of [
    { get localStorage() { throw Error('Storage disabled'); } },
    { localStorage: { getItem: () => 'day', setItem() { throw Error('Quota exceeded'); } } },
  ]) {
    const lights = workshopLighting(host);
    lights.select(true);
    lights.sync();
    assert.equal(lights.current(noon).darkness, 1);
    lights.select(false);
    lights.sync();
    assert.equal(lights.current(midnight).darkness, 0);
  }
});
