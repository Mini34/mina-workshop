import test from 'node:test';
import assert from 'node:assert/strict';
import { discharge, measurements } from '../assets/js/research.js';

test('All 21 Table 3 cases use a 67.2 kΩ resistor and show the measured decay at 1/e', () => {
  assert.equal(measurements.length, 21);
  assert.deepEqual(measurements[0], [.068, .004578]);
  assert.deepEqual(measurements.at(-1), [1000, 70]);
  assert.equal(discharge(6).measured, .1758);
  assert.ok(Math.abs(discharge(6).ideal - .14784) < 1e-10);
  for (const [i, [cap, measured]] of measurements.entries()) {
    const { ideal, markerX, model, fit } = discharge(i);
    assert.ok(i === 0 || cap > measurements[i-1][0]);
    assert.ok(Math.abs(ideal - .0672 * cap) < 1e-10);
    assert.ok(markerX > 45 && markerX < 493);
    assert.ok(Math.abs((markerX - 45) / 112 * ideal - measured) < 1e-10);
    assert.match(model, /L157 124\.25L/);
    assert.match(fit, /^M45 13\.00L/);
    assert.doesNotMatch(fit, /NaN|Infinity/);
  }
});
