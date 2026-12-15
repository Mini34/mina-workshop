import test from 'node:test';
import assert from 'node:assert/strict';
import { acid, sphere, fittedSquare, pig, chartData } from '../assets/js/investigations.js';
import { focusAt, readingAt, views } from '../assets/js/essays.js';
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

test('the Pig recurrence agrees with all seven Table 2 scores and risks', () => {
  const scores = [8.0886,8.1246,8.1418,8.1418,8.1260,8.0957,8.0524];
  const risks = [58.93,60.74,62.45,64.12,65.70,67.21,68.66];
  const {points} = chartData('math',0);
  assert.equal(points.length,7);
  points.forEach(({row},i) => {
    assert.equal(row.x,18+i);
    assert.equal(+row.values[0].toFixed(4),scores[i]);
    assert.equal(+row.values[1].toFixed(2),risks[i]);
  });
  assert.deepEqual(points[2].row.simulation.map(x=>+x.toFixed(3)),[8.161,62.37]);
  assert.equal(pig(20)[0],pig(21)[0]);
  assert.ok(pig(20)[1]<pig(21)[1]);
});

test('chemistry uses the reported pH and apparent Ka with their own uncertainties', () => {
  assert.equal(acid.length,8);
  assert.deepEqual(acid[0],[296.4,2.85,2.0,.1]);
  assert.deepEqual(acid.at(-1),[332.9,2.68,4.4,.2]);
  const ph = chartData('chemistry',0), ka = chartData('chemistry',1);
  for (const [i,[t,mean,k,dk]] of acid.entries()) {
    assert.equal(ph.points[i].x,ph.x(t));
    assert.equal(ph.points[i].y,ph.y(mean));
    assert.equal(ka.points[i].y,ka.y(k));
    assert.ok(Math.abs(ph.points[i].error - (ph.y(mean)-ph.y(mean+.01))) < 1e-9);
    assert.ok(Math.abs(ka.points[i].error - (ka.y(k)-ka.y(k+dk))) < 1e-9);
  }
});

test('the sphere plot converts grams back to kg and distinguishes the low outlier', () => {
  assert.equal(sphere.length,8);
  assert.equal(fittedSquare(0),26.366);
  assert.equal(fittedSquare(1000),994.02+26.366);
  const {study,points} = chartData('physics',0);
  assert.match(study.caption(points[0].row,0),/underestimates/);
  assert.ok(fittedSquare(sphere[0][0])-sphere[0][2] > 3);
  for (const [grams,speed,squared] of sphere.slice(1)) {
    assert.ok(Math.abs(fittedSquare(grams)-squared)<.6);
    assert.ok(Math.abs(speed**2-squared)<.15);
  }
  assert.deepEqual(points.at(-1).row.values,[75.2,8.67]);
});

test('both views keep every point, simulation and error bar within the chart', () => {
  for (const key of ['math','chemistry','physics']) {
    for (const mode of [0,1]) {
      const {points,measure,study} = chartData(key,mode);
      for (const [i,point] of points.entries()) {
        assert.ok(point.x>=57 && point.x<=489);
        assert.ok(!i || point.x>points[i-1].x);
        assert.ok(point.y-point.error>=16 && point.y+point.error<=192);
        if (point.simulation !== undefined) assert.ok(point.simulation>=16 && point.simulation<=192);
        assert.doesNotMatch(measure.format(point.row.values[mode])+study.caption(point.row,mode),/NaN|undefined|Infinity/);
      }
    }
  }
});

test('the English comparison resolves to opposite readings at the range endpoints', () => {
  assert.match(readingAt(0)[1], /prosecutor/);
  assert.match(readingAt(100)[1], /Meursault/);
  assert.deepEqual([100, 44, 0].map(split => readingAt(split)[0]), [0, 1, 2]);
  for (let split = 0; split <= 100; split++) {
    const [reading, caption] = readingAt(split);
    assert.ok([0, 1, 2].includes(reading));
    assert.ok(caption.length);
  }
});

test('each detail reached by button is also reachable by lens position', () => {
  for (const [name, positions] of Object.entries(views)) {
    positions.forEach(([x, y, label, note], i) => {
      assert.ok(x >= 7 && x <= 93 && y >= 12 && y <= 88);
      assert.equal(focusAt(name, x, y), i, label);
      assert.ok(note.length);
    });
  }
  assert.deepEqual([23, 47, 80].map(x => focusAt('history', x, 45)), [1, 0, 2]);
  assert.equal(focusAt('history', 54, 15), 0);
  assert.equal(focusAt('history', 54, 85), 2);
});

test('the second illustrated night keeps moon identities and changes the configuration', () => {
  const { first, second } = views;
  assert.deepEqual(first.map(p => p[2]), ['Jupiter', 'Io', 'Europa', 'Ganymede', 'Callisto']);
  assert.deepEqual(second.map(p => p[2]), first.map(p => p[2]));
  assert.deepEqual(first[0].slice(0, 2), second[0].slice(0, 2));
  assert.ok(first[1][0] > 50 && second[1][0] < 50);
  assert.deepEqual([first, second].map(positions => positions.filter(([x]) => x < 50).length), [2, 3]);
});

test('at each guided stop all four moons clear the lens rim and the edges of the print', () => {
  // In the 3:2 illustration the lens has a 22% radius, a 2% brass ring
  // and a 1.48× zoom. Allow for the largest 2.35% moon on either side.
  const radius = 22, rim = 2, zoom = 1.48, dot = 1.175;
  for (const sky of [views.first, views.second]) {
    for (const [x, y, target] of sky) {
      for (const [left, top, moon] of sky.slice(1)) {
        const distance = Math.hypot(left - x, (top - y) * 2 / 3);
        if (distance > radius + rim + dot) continue;
        const detail = moon + ' while focused on ' + target;
        assert.ok((distance + dot) * zoom < radius, detail);
        const projected = x + (left - x) * zoom;
        assert.ok(projected - dot * zoom > 0 && projected + dot * zoom < 100, detail);
      }
    }
  }
});
