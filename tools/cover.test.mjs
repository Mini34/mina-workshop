import {composition,duration,stories} from '../assets/js/cover-story.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector2, Box3, Vector3 } from '../assets/vendor/three.module.min.js';
import { signal, flux, bloom } from '../assets/js/cover-scenes.js';

for (const build of [signal, flux, bloom]) {
  test(build.name + ' responds to input and returns to its resting pose', () => {
    const scene = build();
    const sample = (pointer, progress, spin) => {
      scene.update(0, new Vector2(pointer, 0), progress, spin);
      scene.root.updateMatrixWorld(true);
      const matrices = [];
      scene.root.traverseVisible(node => {
        if (!node.isMesh) return;
        matrices.push(...node.matrixWorld.elements);
        if (node.isInstancedMesh) matrices.push(...node.instanceMatrix.array);
      });
      assert.ok(matrices.length && matrices.every(Number.isFinite));
      return matrices;
    };
    const rest = sample(0, 0, 0);
    assert.notDeepEqual(sample(-1, 0, 0), sample(1, 0, 0));
    assert.notDeepEqual(rest, sample(0, 0, Math.PI / 3));
    assert.notDeepEqual(rest, sample(0, 1, 0));
    assert.deepEqual(rest, sample(0, 0, 0));
  });
}

test('the stacked plates separate as the camera moves forward', () => {
  const {root, update} = signal();
  const size = progress => {
    update(0, new Vector2(), progress, 0);
    return new Box3().setFromObject(root).getSize(new Vector3()).length();
  };
  assert.ok(size(1) > size(0));
});


test('the six-second tour has two different readable stops and ends in the workshop', () => {
  assert.equal(duration,6000);
  assert.equal(composition(0).title,1);
  assert.equal(composition(.29).project,1);
  assert.equal(composition(.63).result,1);
  assert.equal(composition(1).finish,1);
  assert.equal(new Set(Object.values(stories).map(story => story.note)).size,3);
  let previous = 0;
  for (let i=0;i<=500;i++) {
    const state=composition(i/500);
    const visible=[state.title,state.project,state.result,state.finish].filter(x=>x>.38);
    assert.ok(visible.length<=1);
    assert.ok(state.travel>=previous-1e-10 && state.travel<=1);
    assert.ok(Math.abs(state.side)<=1);
    previous=state.travel;
  }
});

test('the rotor separates the housing and bezel along the shaft', () => {
  const rotor=bloom();
  function depth(progress) {
    rotor.update(0,new Vector2(),progress,0);
    rotor.root.rotation.set(0,0,0);
    return new Box3().setFromObject(rotor.root).getSize(new Vector3()).z;
  }
  assert.ok(depth(.75)>2*depth(0));
});
