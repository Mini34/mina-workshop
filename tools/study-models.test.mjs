import test from 'node:test';
import assert from 'node:assert/strict';
import {studyKinds, studyModel} from '../assets/js/study-models.js';
import {axes} from '../assets/js/plot-data.js';

test('all models are deterministic, finite, bounded and responsive', () => {
  assert.equal(studyKinds.length, 8);
  for (const kind of studyKinds) {
    const base = studyModel(kind, 123);
    assert.deepEqual(base, studyModel(kind, 123));
    for (const setting of [-Infinity, NaN, -1e9, base.min, base.max, 1e9]) {
      const m = studyModel(kind, 123, setting);
      assert.ok(m.current >= m.min && m.current <= m.max, kind);
      assert.ok(m.lines.length >= 1 && m.lines.length <= 3, kind);
      for (const l of m.lines) {
        assert.equal(l.values.length, m.lines[0].values.length);
        assert.ok(l.values.every(Number.isFinite), kind);
      }
      assert.ok(m.metrics.every(x => typeof x.value === 'string'));
    }
    assert.notDeepEqual(studyModel(kind,123,base.min).lines, studyModel(kind,123,base.max).lines, kind);
  }
  assert.throws(() => studyModel('unknown'), RangeError);
});

test('drift grows linearly and voltage sag is confined to seven cycles', () => {
  const d = studyModel('drift', 17, 2).lines[2].values;
  assert.ok(Math.abs(d.at(-1)-d[0]-4)<1e-4);
  const v = studyModel('quality', 17, 40).lines[0].values;
  assert.equal(v.filter(x => x < v[0]).length, 7);
  assert.ok(Math.abs(v[6]-v[0]*0.6)<1e-4);
});

test('battery energy is conserved and never negative', () => {
  for (const initial of [0,1,12,24]) {
    const m = studyModel('dispatch', 19, initial);
    const draw = m.lines[1].values.reduce((a,b)=>a+b,0);
    const left = m.lines[2].values.at(-1);
    assert.ok(Math.abs(initial-draw-left)<0.001);
    assert.ok(m.lines[2].values.every(x=>x>=0));
  }
});

test('RC time scales with resistance and charge rises monotonically', () => {
  const a = studyModel('startup', 5, 10).lines[0].values;
  const b = studyModel('startup', 5, 100).lines[0].values;
  assert.equal(a[0],0);
  assert.ok(a.at(-1)>b.at(-1));
  assert.ok(b.every((x,i)=>i===0 || x>=b[i-1]));
});

test('telemetry tolerance counts and queue conservation', () => {
  assert.equal(studyModel('telemetry', 9, 0).metrics[0].value,'0');
  assert.equal(studyModel('telemetry', 9, 40).metrics[0].value,'2');
  for (const kind of ['throughput','service']) {
    const m = studyModel(kind, 9, 2);
    const [queue, served] = m.lines.map(l=>l.values);
    const arrivals = kind==='service' ? parseInt(m.metrics[0].value) : m.current;
    for (let i=0;i<queue.length;i++) {
      assert.equal(queue[i],(i ? queue[i-1] : 0)+arrivals-served[i]);
    }
    if (kind === 'service') assert.equal(studyModel(kind,9,16).lines[0].values.at(-1),0);
    else assert.ok(studyModel(kind,9,16).lines[0].values.at(-1) > 0);
  }
});

test('supply components sum to constant demand', () => {
  for (const share of [0,50,100]) {
    const m = studyModel('supply', 42, share);
    const [a,b] = m.lines.map(l=>l.values);
    assert.ok(a.every((x,i)=>Math.abs(x+b[i]-a[0]-b[0])<1e-4));
    assert.ok(b.every(x=>x>=0));
    if (!share) assert.ok(a.every(x=>x===0));
  }
});

test('the charging chart always reaches the 90% point it asks about', () => {
  const {factor,target} = axes.startup;
  assert.equal(target,90);
  for (let seed=0; seed<200; seed++) {
    for (const ohms of [10,40,100]) {
      const values = studyModel('startup',seed,ohms).lines[0].values;
      assert.ok(values.at(-1)>=target, `${ohms} ohm, seed ${seed}`);
      const stated = parseFloat(studyModel('startup',seed,ohms).metrics[1].value);
      assert.ok(stated<=factor*(values.length-1));
      // The plotted samples and the stated time describe the same crossing.
      const first = values.findIndex(v=>v>=target);
      assert.ok(factor*(first-1)<=stated+.01 && stated<=factor*first+.01);
    }
  }
});
