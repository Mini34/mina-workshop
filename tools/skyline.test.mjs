import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eveningInterval, supplyAt } from '../assets/js/skyline.js';
import { simulateMicrogrid } from '../assets/js/studio-demos.js';

test('the window starts dark at the 18:00 sample before connecting the battery', () => {
  assert.equal(17 * 60 + 15 * eveningInterval, 18 * 60);
  assert.deepEqual(supplyAt('blackout'), { demand: 7, supplied: 0, grid: 0, battery: 0 });
});

test('the seven light banks follow the islanded and grid-supported dispatch rows', () => {
  for (const [step, connected, expected] of [['islanded', false, 5], ['restored', true, 7]]) {
    const model = simulateMicrogrid(connected).rows[eveningInterval];
    const { demand, supplied, battery, grid } = supplyAt(step);
    assert.equal(demand, model.demand);
    assert.equal(supplied, expected);
    assert.equal(battery + grid, supplied);
    assert.ok(Math.abs(demand - supplied - model.unserved) < 1e-8);
    assert.ok(Math.abs(battery - model.battery) < 1e-8);
    assert.equal(grid, model.grid);
  }
});

test('the window card markup has every part the script fills in', () => {
  const page = readFileSync(new URL('../workbench.html', import.meta.url), 'utf8');
  const script = readFileSync(new URL('../assets/js/skyline.js', import.meta.url), 'utf8');
  const parts = [...script.matchAll(/\bget\('([.#])([\w-]+)'\)/g)];
  assert.ok(parts.length > 5);
  for (const [, kind, name] of parts) {
    const attribute = kind === '#' ? `id="${name}"` : new RegExp(`class="[^"]*\\b${name}\\b`);
    assert.ok(kind === '#' ? page.includes(attribute) : attribute.test(page), kind + name);
  }
  assert.doesNotMatch(script, /\bget\('h\d'\)/, 'Heading levels can change; select the heading by id.');
});
