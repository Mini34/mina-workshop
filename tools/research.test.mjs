import test from 'node:test';
import assert from 'node:assert/strict';
import { acid, sphere, fittedSquare, pig, chartData } from '../assets/js/investigations.js';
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
