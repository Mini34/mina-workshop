import test from 'node:test';
import assert from 'node:assert/strict';
import { coverMotion } from '../assets/js/cover-motion.js';
import { composition } from '../assets/js/cover-story.js';
import { signal, flux, bloom } from '../assets/js/cover-scenes.js';

const screens = 3.2;
const start = .245;
function scroll(speed, hz = 60) {
  const drive = coverMotion();
  drive.advance(start, screens, 0);
  for (let i = 1; i <= hz / 10; i++) {
    const p = start + speed * i / (hz * screens);
    assert.equal(composition(p).travel, composition(start).travel);
    drive.advance(p, screens, 1 / hz);
  }
  return drive;
}

test('faster scrolling accelerates all three covers even while the camera holds', () => {
  const rest = scroll(0).state, slow = scroll(.2).state, fast = scroll(2.8).state;
  for (const key of ['rotor', 'reelTurns', 'sweep', 'boost']) {
    assert.ok(rest[key] < slow[key] && slow[key] < fast[key], key);
  }
  assert.ok(Math.abs(scroll(2.8, 30).state.boost - fast.boost) < 1e-8);
});

test('a flick coasts down, reverses the reel and never skips half a blade or spoke', () => {
  const drive = scroll(2.8);
  const p = start + .28 / screens;
  function step(position, dt) {
    const before = {...drive.state};
    const next = drive.advance(position, screens, dt);
    const angle = (next.rotor - before.rotor + 2 * Math.PI) % (2 * Math.PI);
    assert.ok(angle > 0 && angle < Math.PI / 21);
    assert.ok(Math.abs(next.reelTurns - before.reelTurns) < 1 / 12);
    return next;
  }
  const peak = {...drive.state};
  const coast = {...step(p, .065)};
  assert.ok(coast.boost < peak.boost && coast.boost > 0);
  assert.ok(coast.reelTurns > peak.reelTurns);
  for (let i = 0; i < 60; i++) step(p, .05);
  assert.ok(drive.state.boost < .00001);
  const forward = drive.state.reelTurns;
  assert.ok(step(start, .065).reelTurns < forward);
  for (let i = 0; i < 90; i++) step(start, .05);
  assert.ok(Math.abs(drive.state.reelTurns - scroll(0).state.reelTurns) < 1e-8);
});

test('restoring a tab adds no impulse, scrolling back from the ending does', () => {
  const drive = scroll(2.8);
  drive.reset();
  assert.equal(drive.advance(.73, screens, 1 / 60).boost, 0);
  const still = {...drive.state};
  assert.deepEqual(drive.advance(.73, screens, 0), still);
  drive.reset(1);
  const full = drive.state.reelTurns;
  const back = drive.advance(.8, screens, 1 / 30);
  assert.ok(back.boost > 0 && back.reelTurns < full);
});

test('the rotor, cable guide and Pico sample follow the drive at a fixed camera pose', () => {
  const rotor = bloom(), spool = flux(), pico = signal();
  const rest = scroll(0).state, flick = scroll(2.8).state;
  const pose = (scene, motion, p = start) =>
    scene.update(0, {x:0, y:0}, composition(p).travel, 0, motion);
  pose(rotor, flick);
  assert.equal(rotor.root.getObjectByName('Turbine rotor').rotation.z, -flick.rotor);
  const guide = spool.root.getObjectByName('Traverse carriage');
  const cable = spool.root.getObjectByName('Cable winding');
  const reel = spool.root.getObjectByName('Take-up reel');
  pose(spool, rest);
  const z = guide.position.z, angle = reel.rotation.z;
  pose(spool, flick);
  const turns = (reel.rotation.z - angle) / (2 * Math.PI);
  assert.ok(turns > 0 && Math.abs(guide.position.z - z - turns * .103) < 1e-6);
  assert.equal(guide.position.z, cable.position.z);
  const sample = pico.root.getObjectByName('RC sample');
  pose(pico, rest);
  const initial = sample.position.clone();
  pose(pico, flick);
  assert.ok(sample.position.distanceTo(initial) > .01);
  pose(pico, rest, .63);
  const measured = sample.position.clone();
  pose(pico, flick, .63);
  assert.ok(sample.position.distanceTo(measured) < 1e-8);
});
