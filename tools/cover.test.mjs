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
