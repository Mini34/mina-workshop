import assert from 'node:assert/strict';
import test from 'node:test';
import { dispatchEvening } from '../assets/js/demos.js';

test('evening dispatch balances every available starting charge and grid state', () => {
  for (const connected of [true, false]) {
    for (let charge = 15; charge <= 95; charge += 5) {
      const rows = dispatchEvening(charge, connected);
      assert.equal(rows.length, 8);
      for (const row of rows) {
        assert.ok(Math.abs(row.solar + row.battery + row.grid + row.short - row.demand) < 1e-9);
        assert.ok(row.battery <= 5 && row.grid <= (connected ? 6 : 0));
        assert.ok(row.charge >= .15 && row.charge <= .95);
      }
    }
  }
});

test('55% starting charge illustrates stored-energy and grid limits', () => {
  const sum = rows => rows.reduce((total, row) => total + row.short / 4, 0);
  assert.equal(sum(dispatchEvening(55, false)).toFixed(2), '4.94');
  assert.equal(sum(dispatchEvening(95, false)).toFixed(2), '3.06');
  assert.equal(sum(dispatchEvening(55, true)).toFixed(2), '0.00');
});
