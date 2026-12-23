const resumeImage = new URL('../img/workshop-resume-preview.png', import.meta.url).href;

// A separate camera view keeps the papers inside the available area, including
// when the consulting panel occupies the right-hand side of the workshop.
export function certificateLayout(width, height, withPanel = false) {
  const panel = withPanel ? Math.min(304, width * .27) + width * .04 : 0;
  const available = width - panel;
  // The room has one physical arrangement. The panel changes the camera only.
  const stacked = width / height < 1.16;
  // Coordinates are [height, depth] on the right gallery wall.
  const utek = stacked ? [3.03, -1.35] : [2.23, -1.35];
  const cpr = stacked ? [1.87, -1.35] : [2.23, -.15];
  const span = Math.max(stacked ? 2.58 : 1.54, (stacked ? 1.37 : 2.62) * height / available);
  const y = (utek[0] + cpr[0]) / 2 - .08;
  const z = (utek[1] + cpr[1]) / 2 + panel * span / (2 * height);
  return { utek, cpr, span, y, z };
}

export async function addWorkshopGallery({ THREE, model, renderer, certificateImages }) {
  const walnut = new THREE.MeshStandardMaterial({ color: '#4a3324', roughness: .46 });
  const brass = new THREE.MeshStandardMaterial({ color: '#c4a068', roughness: .32, metalness: .9 });
  const canvasSurface = (width, height, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    return new THREE.MeshBasicMaterial({ map, toneMapped: false });
  };

  const soft = document.createElement('canvas');
  soft.width = soft.height = 128;
  const blur = soft.getContext('2d');
  // Overlapping strokes fade the edge without relying on canvas filters.
  for (let i = 0; i < 16; i++) {
    blur.fillStyle = 'rgba(24, 17, 12, .055)';
    blur.fillRect(i, i, 128 - 2 * i, 128 - 2 * i);
  }
  const shade = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), transparent: true, depthWrite: false });

  function mountFrame({ name, at, angle = 0, width, height, surface, action }) {
    const mount = new THREE.Group();
    mount.name = name;
    mount.position.set(...at);
    mount.rotation.y = angle;

    const back = new THREE.Mesh(new THREE.BoxGeometry(width + .048, height + .048, .037), walnut);
    const inset = new THREE.Mesh(new THREE.PlaneGeometry(width + .018, height + .018), brass);
    inset.position.z = .019;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), surface);
    face.position.z = .0205;
    if (action) {
      for (const part of [back, inset, face]) part.userData.workshopAction = action;
    }
    mount.add(back, inset, face);
    // The frames move with the layout, so they carry their own soft shadow.
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.16, height * 1.16), shade);
    shadow.position.set(width * .012, -height * .03, -.0165);
    if (action) shadow.userData.workshopAction = action;
    mount.add(shadow);
    model.add(mount);
    return mount;
  }

  const university = canvasSurface(1536, 180, (ctx, width, height) => {
    ctx.fillStyle = '#152e45';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#bc9e6d';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, width - 28, height - 28);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbf2df';
    ctx.font = '74px Georgia, serif';
    ctx.fillText('UNIVERSITY OF TORONTO', width / 2, height * .55, width - 120);
    ctx.fillStyle = '#e2c59b';
    ctx.font = '600 30px system-ui';
    ctx.fillText('ELECTRICAL ENGINEERING', width / 2, height * .82, width - 145);
  });
  mountFrame({ name: 'University of Toronto · Electrical Engineering', at: [-1.62, 3.60, -2.727],
    width: 2.83, height: .30, surface: university });

  const resumePage = new Image();
  resumePage.src = resumeImage;
  const documents = Object.entries(certificateImages);
  const [hasPreview, ...ready] = await Promise.all([resumePage, ...documents.map(([, image]) => image)]
    .map(image => image.decode().then(() => true, () => false)));
  const resume = canvasSurface(620, 805, (ctx, width, height) => {
    ctx.fillStyle = '#ede4d0';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#233e50';
    ctx.textAlign = 'center';
    ctx.font = '54px Georgia, serif';
    ctx.fillText('Résumé', width / 2, 77);
    ctx.strokeStyle = '#ad9975';
    ctx.beginPath();
    ctx.moveTo(62, 96);
    ctx.lineTo(width - 62, 96);
    ctx.stroke();
    if (hasPreview) ctx.drawImage(resumePage, 56, 119, 508, 658);
  });
  const resumeFrame = mountFrame({ name: 'Mina Soliman · framed résumé', at: [-4.359, 2.87, -.49], angle: Math.PI / 2,
    width: .62, height: .805, surface: resume, action: 'resume' });

  // Replace the model's printed case summary, including its individual glyph
  // meshes. The display and the enlarged view use the same decoded image.
  const frames = {};
  const anchors = {};
  model.traverse(mesh => {
    if (mesh.isMesh && /^UTEK /.test(mesh.userData.name || mesh.name.replaceAll('_', ' '))) {
      mesh.visible = false;
      mesh.castShadow = false;
    }
  });
  for (const [index, [id, image]] of documents.entries()) {
    if (!ready[index]) continue;
    const surface = canvasSurface(1188, 984, (ctx, w, h) => {
      ctx.fillStyle = '#f8f5ea';
      ctx.fillRect(0, 0, w, h);
      const scale = Math.min((w - 70) / image.naturalWidth, (h - 70) / image.naturalHeight);
      const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
      ctx.drawImage(image, (w - width) / 2, (h - height) / 2, width, height);
    });
    const frame = mountFrame({
      name: id.toUpperCase() + ' certificate', at: [4.499, 2.23, -1.35], angle: -Math.PI / 2,
      width: .99, height: .82, surface, action: 'certificate-' + id,
    });
    const label = new THREE.Object3D();
    label.position.set(0, -.434, .022);
    frame.add(label);
    frames[id] = frame;
    anchors[id] = label;
  }

  function arrange(layout) {
    for (const [id, frame] of Object.entries(frames)) {
      const [y, z] = layout[id];
      frame.position.set(4.499, y, z);
    }
  }
  return {resumeFrame, anchors, frames, arrange};
}
