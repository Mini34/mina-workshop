import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ballRadius, duration, feedPosition, goal, impact, playAt, release, score } from '../assets/js/aries-play.js';

const close = (a,b,tolerance=1e-6) => assert.ok(Math.abs(a-b)<tolerance, a+' differs from '+b);

test('the ball stays on the stand until Aries reaches it, then contacts each GLB roller', () => {
  const data=readFileSync(new URL('../assets/models/workshop-studio.glb',import.meta.url));
  const {nodes}=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString());
  for(const time of [0,.6,1.36]) {
    const state=playAt(time);
    close(state.z,feedPosition.z);
    close(state.y,feedPosition.y);
  }
  for(const [number,time] of [[1,1.36],[1,1.75],[2,release]]) {
    const shaft=nodes.find(n=>n.name==='green intake roller '+number+' core');
    const [,y,z]=shaft.translation;
    const state=playAt(time);
    close(Math.hypot(state.y-y,state.z-z-state.robot),ballRadius+.038);
  }
  assert.ok(playAt(1.36).robot>playAt(0).robot);
  assert.ok(playAt(release).robot<playAt(1.36).robot);
});

test('the ball leaves the belt continuously, flies over the rim and enters through the centre', () => {
  const dt=.000001;
  for(const axis of ['y','z']) {
    const rate=t=>(playAt(t+dt)[axis]-playAt(t)[axis])/dt;
    close(rate(release-dt),rate(release),.0001);
    close(rate(impact-dt),rate(impact),.0001);
  }
  const peak=playAt((release+score)/2);
  assert.ok(peak.y>goal.y+2*ballRadius);
  const entry=playAt(score);
  close(entry.y,goal.y);
  close(entry.z,goal.z);
  assert.ok(playAt(score+.01).y<entry.y);
  for(let t=release;t<impact;t+=.002) {
    const s=playAt(t);
    const distance=Math.hypot(Math.abs(s.z-goal.z)-goal.radius,s.y-goal.y);
    assert.ok(distance>ballRadius+.014,'ball must clear the rim');
  }
});

test('the pocket stretches, settles with the ball inside and supports deterministic scrubbing', () => {
  const end=playAt(duration);
  assert.ok(playAt(impact+.09).stretch>.04);
  assert.ok(Math.abs(end.sway)<.002);
  close(end.y-ballRadius,goal.y-goal.depth,.001);
  close(end.z,goal.z,.002);
  assert.equal(end.stage,'Scored');
  for(let t=duration;t>=0;t-=.017) {
    const sample=playAt(t);
    for(const v of Object.values(sample)) if(typeof v==='number') assert.ok(Number.isFinite(v));
  }
  assert.deepEqual(playAt(duration),end);
  assert.deepEqual(playAt(-1),playAt(0));
});
