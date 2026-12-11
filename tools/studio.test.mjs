import assert from 'node:assert/strict';
import test from 'node:test';
import { converterCases, windSample, windStageTime } from '../assets/js/quality-ut-wind-study.js';
import { qualityData, simulateMicrogrid } from '../assets/js/studio-demos.js';

test('archived upper-input UT Wind run keeps K2 open when startup never qualifies', () => {
  const run = converterCases.high;
  assert.equal(run.vin, 68);
  assert.equal(run.events[5], null);
  assert.ok(run.metrics.final > 60);

  const atEnd = windSample({ caseId: 'high', time: run.view.b });
  assert.equal(atEnd.phase, 4);
  assert.equal(atEnd.k1, true);
  assert.equal(atEnd.k2, false);
  assert.equal(windStageTime('high', 'load'), run.view.b);
});

test('nominal UT Wind load-check time is after the archived K2 connection event', () => {
  const run = converterCases.nominal;
  const loadCheck = windStageTime('nominal', 'load');
  const sample = windSample({ caseId: 'nominal', time: loadCheck });

  assert.ok(loadCheck > run.events[5]);
  assert.equal(sample.k2, true);
  assert.equal(sample.phase, 5);
});

test('microgrid dispatch accounts for demand and bounds grid and battery output', () => {
  for (const gridAvailable of [true, false]) {
    const { rows, unmet, gridEnergy, batteryEnergy } = simulateMicrogrid(gridAvailable);
    assert.equal(rows.length, 8);

    for (const row of rows) {
      assert.ok(Math.abs(row.solar + row.battery + row.grid + row.unserved - row.demand) < 1e-9);
      assert.ok(row.battery >= 0 && row.battery <= 5);
      assert.ok(row.grid >= 0 && row.grid <= (gridAvailable ? 6 : 0));
      assert.ok(row.charge >= 0.15 && row.charge <= 0.65);
    }

    assert.ok(unmet >= 0);
    assert.ok(gridEnergy >= 0);
    assert.ok(batteryEnergy >= 0);
  }
});

test('the same startup instant shows opposite load states at 20 V and 68 V', () => {
  const time = windStageTime('low', 'load');
  const low = windSample({ caseId: 'low', time });
  const high = windSample({ caseId: 'high', time });
  assert.equal(low.k2, true);
  assert.equal(high.k2, false);
  assert.ok(Math.abs(low.voltage - 60) < 1);
});

test('scope presets use the 120 V reference and consistent sinusoidal peaks', () => {
  assert.equal(qualityData.nominal.rms, 120);
  assert.equal(qualityData.sag.rms, 96);
  assert.equal(qualityData.swell.rms, 144);
  for (const { rms, peak } of Object.values(qualityData)) {
    assert.ok(Math.abs(peak / Math.SQRT2 - rms) < 1e-9);
  }
});
