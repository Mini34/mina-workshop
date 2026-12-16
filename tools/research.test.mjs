import test from 'node:test';
import assert from 'node:assert/strict';
import { acid, sphere, fittedSquare, pig, chartData, nearestReading } from '../assets/js/investigations.js';
import { focusAt, readingAt, views } from '../assets/js/essays.js';
import { isArchive, sources, spotFor, wheelStep } from '../assets/js/archives.js';
import { discharge, measurements } from '../assets/js/research.js';

test('graph scrubbing snaps to each actual reading on uneven axes', () => {
  for (const key of ['math', 'chemistry', 'physics']) {
    for (const mode of [0, 1]) {
      const { points } = chartData(key, mode);
      points.forEach((point, i) => assert.equal(nearestReading(points, point.x / 510), i));
      assert.equal(nearestReading(points, 0), 0);
      assert.equal(nearestReading(points, 1), points.length - 1);
    }
  }
});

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
  assert.deepEqual([23, 47, 72, 80].map(x => focusAt('history', x, 45)), [1, 0, 2, 4]);
  assert.equal(focusAt('history', 54, 15), 0);
  // Off the torn edge and away from handwriting, do not guess a detail.
  assert.equal(focusAt('history', 54, 85), -1);
});

test('all historical sources have five accessible targets with distinct comparison notes', () => {
  assert.deepEqual(Object.keys(sources), ['history', 'stone', 'scrolls']);
  for (const key of [null, 'first', 'toString', '__proto__', 'constructor', '']) assert.equal(isArchive(key), false);
  const readings = new Set();
  for (const [key, { details, action }] of Object.entries(sources)) {
    assert.ok(isArchive(key));
    assert.equal(details.length, 5);
    assert.equal(new Set(action).size, 2);
    for (const [i, [, , label, note, extra]] of details.entries()) {
      for (const reading of [note, extra]) {
        assert.ok(reading?.trim(), label);
        assert.ok(!readings.has(reading), label);
        readings.add(reading);
      }
      for (const joined of [false, true]) {
        const [x, y] = spotFor(key, i, joined);
        assert.ok(x > 7 && x < 93 && y >= 12 && y < 79, label);
        assert.equal(focusAt(key, x, y, joined), i, label);
        assert.equal(focusAt(key, x - 2, y + 3, joined), i, label);
        for (let j = 0; j < i; j++) {
          const [a, b] = spotFor(key, j, joined);
          // Allow a 34 px touch target even on a 270 px wide plate.
          assert.ok(Math.hypot(x - a, (y - b) * 2 / 3) * 2.7 > 34, label);
        }
      }
    }
  }
  assert.equal(readings.size, 30);
});

test('the torn edges stay central while parchment details follow each moving piece', () => {
  const delta = i => {
    const split = spotFor('scrolls', i);
    return spotFor('scrolls', i, true).map((v, j) => v - split[j]);
  };
  assert.deepEqual(delta(0), [0, 0]);
  assert.deepEqual(delta(1), [4.5, 4]);
  assert.deepEqual(delta(2), [-4.5, -4]);
  assert.deepEqual(delta(3), delta(2));
  assert.deepEqual(delta(4), delta(1));
});

const wheel = (deltaY, timeStamp = 0, options = {}) => ({ deltaX: 0, deltaY, timeStamp, deltaMode: 0, ...options });

test('wheel navigation absorbs inertia, permits reversals and releases at either end', () => {
  assert.equal(wheelStep(wheel(-50), 0, 5), null);
  assert.equal(wheelStep(wheel(50), 4, 5), null);
  const start = wheelStep(wheel(16), 3, 5);
  assert.equal(start.index, 3);
  const end = wheelStep(wheel(20, 20), 3, 5, start);
  assert.equal(end.index, 4);
  const tail = wheelStep(wheel(8, 40), 4, 5, end);
  assert.equal(tail.index, 4);
  assert.equal(wheelStep(wheel(45, 230), 4, 5, tail), null);
  assert.equal(wheelStep(wheel(-45, 65), 4, 5, tail).index, 3);
  assert.equal(wheelStep(wheel(45), -1, 5).index, 0);
  assert.equal(wheelStep(wheel(-45), -1, 5).index, 4);
});

test('continuous scrolling can advance again and browser gestures pass through', () => {
  let state = null;
  for (let t = 0; t <= 400; t += 50) {
    state = wheelStep(wheel(42, t), state?.index ?? 0, 5, state);
    assert.equal(state.index, t < 380 ? 1 : 2);
  }
  for (const options of [{ctrlKey: true}, {metaKey: true}, {shiftKey: true}, {deltaX: 60}]) {
    assert.equal(wheelStep(wheel(45, 0, options), 1, 5), null);
  }
  assert.equal(wheelStep(wheel(0), 1, 5), null);
  assert.equal(wheelStep(wheel(2, 0, {deltaMode: 1}), 1, 5).index, 2);
  assert.equal(wheelStep(wheel(-1, 0, {deltaMode: 2}), 1, 5).index, 0);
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
