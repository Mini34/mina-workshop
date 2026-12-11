/** Restore the authored Toronto photograph to the live window matte.
 * Call after the model has been added to the scene. The returned cleanup
 * restores the original matte and disposes only the resources created here.
 */
export async function improveWorkshopOutdoors({ THREE, scene, model }) {
  let matte;
  model.traverse(object => {
    if ((object.userData.name ?? object.name) === 'City outside the lab') matte = object;
  });
  if (!matte?.isMesh) return () => {};
  model.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(matte);
  if (bounds.isEmpty()) return () => {};
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to load the local workshop window image.'));
    img.src = new URL('../img/quality-outdoor-toronto.webp', import.meta.url).href;
  });

  // Cover the authored window proportions while keeping the skyline and CN
  // Tower visible. Lift the dark source for a readable dusk through glass.
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = Math.round(canvas.width * size.y / size.x);
  const ctx = canvas.getContext('2d', { alpha: false });
  const sourceHeight = image.width * canvas.height / canvas.width;
  const sourceY = Math.max(0, Math.min(image.height - sourceHeight, image.height * .18));
  ctx.filter = 'brightness(1.3) saturate(0.94)';
  ctx.drawImage(image, 0, sourceY, image.width, sourceHeight, 0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  // Set the city back from the glazing so the window frame moves against
  // the horizon as the camera approaches the bench.
  const geometry = new THREE.PlaneGeometry(size.x * 1.52, size.y * 1.52);
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  const view = new THREE.Mesh(geometry, material);
  view.name = 'Toronto dusk window view';
  view.position.set(center.x, center.y + .09, bounds.min.z - .92);
  view.castShadow = false;
  view.receiveShadow = false;
  const wasVisible = matte.visible;
  matte.visible = false;
  scene.add(view);
  return () => {
    matte.visible = wasVisible;
    scene.remove(view);
    geometry.dispose();
    material.dispose();
    texture.dispose();
  };
}
