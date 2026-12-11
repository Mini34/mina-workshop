/** Restore the authored Toronto photograph to the live window matte.
 * Call after the model has been added to the scene. The returned disposer
 * restores the original matte and disposes only the resources created here.
 */
export async function improveWorkshopOutdoors({ THREE, scene, model }) {
  let matte;
  model.traverse(object => {
    if ((object.userData.name ?? object.name) === 'City outside the lab') matte = object;
  });
  if (!matte?.isMesh) return;
  model.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(matte);
  if (bounds.isEmpty()) return;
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
  let daylight;
  function tintSky(value) {
    if (daylight === value) return;
    daylight = value;
    ctx.save();
    ctx.filter = 'brightness(1.3) saturate(0.94)';
    ctx.drawImage(image, 0, sourceY, image.width, sourceHeight, 0, 0, canvas.width, canvas.height);
    // Put the daylight wash behind the frame, on the same matte as the sky.
    if (value > 0) {
      ctx.filter = 'none';
      ctx.scale(canvas.width / image.width, canvas.width / image.width);
      ctx.translate(0, -sourceY);
      const sky = ctx.createLinearGradient(0, 275, 0, 590);
      sky.addColorStop(0, '#63bdff');
      sky.addColorStop(.54, '#c2d8f6');
      sky.addColorStop(1, 'transparent');
      ctx.fillStyle = sky;
      ctx.globalAlpha = value * .46;
      ctx.fillRect(0, sourceY, image.width, sourceHeight);
    }
    ctx.restore();
  }
  tintSky(0);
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
  // Keep artwork and interactive lights in source-photo pixels. Reproject
  // only when the camera moves. The ambient layer never rerenders the room.
  const point = new THREE.Vector3();
  function project(camera, width, height) {
    const screen = (x, y, z) => {
      point.set(x, y, z).project(camera);
      return [(1 + point.x) * width / 2, (1 - point.y) * height / 2];
    };
    const unit = geometry.parameters.width / image.width;
    const photo = (x, y) => screen(
      view.position.x + (x - image.width / 2) * unit,
      view.position.y + (sourceY + sourceHeight / 2 - y) * unit,
      view.position.z,
    );
    // Openings between the physical mullions, header, transom and ledge.
    const panes = new Path2D();
    const posts = [-4.29, -2.99, -1.53, -.07, 1.22];
    for (let i = 1; i < posts.length; i++) {
      const l = posts[i - 1] + .05, r = posts[i] - .05;
      // The electronics backboard covers the lower part of the first bay.
      const openings = i === 1 ? [[3.45, 3.08]] : [[3.45, 2.016], [1.984, 1.434]];
      for (const [top, bottom] of openings) {
        panes.moveTo(...screen(l, top, -2.76));
        panes.lineTo(...screen(r, top, -2.76));
        panes.lineTo(...screen(r, bottom, -2.76));
        panes.lineTo(...screen(l, bottom, -2.76));
        panes.closePath();
      }
    }
    const ledge = screen(width <= 620 ? -1.15 : -.44, 1.46, -2.69);
    return { photo, panes, ledge };
  }
  function shade(darkness, outage, daylightAmount) {
    if (daylight !== daylightAmount) {
      tintSky(daylightAmount);
      texture.needsUpdate = true;
    }
    const dim = 1 - outage * .42;
    material.color.setRGB(1 - .74 * darkness, 1 - .66 * darkness, 1 - .37 * darkness).multiplyScalar(dim);
  }
  function dispose() {
    matte.visible = wasVisible;
    scene.remove(view);
    geometry.dispose();
    material.dispose();
    texture.dispose();
  }
  return { project, shade, dispose };
}
