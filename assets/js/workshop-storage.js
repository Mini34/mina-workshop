/** Add compact, carefully fitted storage beneath the two electrical worktops. */
export function addStorage({ THREE, model }) {
  if (!THREE || !model) throw new Error('addStorage requires THREE and a loaded model.');

  const root = new THREE.Group();
  root.name = 'Workshop under-bench storage';
  model.add(root);

  const materials = {
    navy: new THREE.MeshStandardMaterial({ color: 0x172b3c, roughness: 0.42, metalness: 0.28 }),
    navyEdge: new THREE.MeshStandardMaterial({ color: 0x263d4e, roughness: 0.48, metalness: 0.24 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb87545, roughness: 0.32, metalness: 0.72 }),
    wheel: new THREE.MeshStandardMaterial({ color: 0x202a30, roughness: 0.66, metalness: 0.12 }),
    wheelHub: new THREE.MeshStandardMaterial({ color: 0x9b7957, roughness: 0.35, metalness: 0.58 }),
    carton: new THREE.MeshStandardMaterial({ color: 0xb98c5b, roughness: 0.91 }),
    cartonLight: new THREE.MeshStandardMaterial({ color: 0xcaa174, roughness: 0.9 }),
    tape: new THREE.MeshStandardMaterial({ color: 0xd6c29b, roughness: 0.74 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x20292e, roughness: 0.45, metalness: 0.16 }),
    cableAccent: new THREE.MeshStandardMaterial({ color: 0x55777a, roughness: 0.48, metalness: 0.12 }),
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wheelGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.022, 12);
  const hubGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.024, 10);
  const handleGeo = new THREE.BoxGeometry(0.09, 0.012, 0.012);
  const labelFrameGeo = new THREE.BoxGeometry(0.112, 0.038, 0.006);
  const labelFaceGeo = new THREE.PlaneGeometry(0.096, 0.024);

  function instances(name, geometry, material, entries) {
    if (!entries.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    mesh.name = name;
    const object = new THREE.Object3D();
    entries.forEach(({ position, scale = [1, 1, 1], rotation = [0, 0, 0] }, index) => {
      object.position.set(...position);
      object.scale.set(...scale);
      object.rotation.set(...rotation);
      object.updateMatrix();
      mesh.setMatrixAt(index, object.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  function labelTexture(title, detail, tint = '#e9dfc9') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = '#22313a';
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText(title, 12, 39, 232);
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillStyle = '#546064';
    ctx.fillText(detail, 12, 69, 232);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  }

  const labels = {
    drawer: labelTexture('ELECTRICAL', 'FIELD DRAWERS'),
    passive: labelTexture('PASSIVES', 'R · C · L / SORTED'),
    sensors: labelTexture('SENSORS', 'HALL · TEMP · LIGHT'),
    leads: labelTexture('TEST LEADS', 'BNC · BANANA · USB'),
  };

  const cabinetParts = { bodies: [], faces: [], stripes: [], handles: [], holders: [], wheels: [], hubs: [] };
  const cartons = { bodies: [], tape: [], labels: [] };

  function addCabinet({ x, z, width, depth, height, floorY, rows = 3 }) {
    const bodyY = floorY + height / 2 + 0.045;
    cabinetParts.bodies.push({ position: [x, bodyY, z], scale: [width, height, depth] });
    const rowHeight = height / rows;
    for (let row = 0; row < rows; row++) {
      const y = floorY + 0.045 + rowHeight * (row + 0.5);
      const faceDepth = 0.018;
      const faceZ = z + depth / 2 + faceDepth / 2;
      cabinetParts.faces.push({ position: [x, y, faceZ], scale: [width - 0.025, rowHeight - 0.012, faceDepth] });
      cabinetParts.stripes.push({ position: [x, y + rowHeight * 0.34, faceZ + 0.011], scale: [width - 0.045, 0.008, 0.003] });
      cabinetParts.handles.push({ position: [x, y + rowHeight * 0.04, faceZ + 0.013] });
      cabinetParts.holders.push({ position: [x, y - rowHeight * 0.18, faceZ + 0.014] });
    }
    const wheelY = floorY + 0.032;
    for (const dx of [-width * 0.37, width * 0.37]) {
      for (const dz of [-depth * 0.34, depth * 0.34]) {
        cabinetParts.wheels.push({ position: [x + dx, wheelY, z + dz], rotation: [Math.PI / 2, 0, 0] });
        cabinetParts.hubs.push({ position: [x + dx, wheelY, z + dz], rotation: [Math.PI / 2, 0, 0] });
      }
    }
  }

  // Wind-bench local envelope: 1.60 × 0.80 m top, 0.82 m apron underside;
  // legs at x ±0.68 and z ±0.30, with stretchers at y=0.20 on the rear line.
  // The shallow cabinet sits forward of the stretcher and between both leg pairs.
  const windOrigin = [1.48, 0, 1.18];
  const windAngle = 0.10;
  const windPoint = (x, y, z) => [
    windOrigin[0] + Math.cos(windAngle) * x + Math.sin(windAngle) * z,
    y,
    windOrigin[2] - Math.sin(windAngle) * x + Math.cos(windAngle) * z,
  ];
  const windCabinet = { x: 0, z: 0.055, width: 0.49, depth: 0.30, height: 0.43, floorY: 0, rows: 3 };
  const windStart = Object.fromEntries(Object.entries(cabinetParts).map(([key, entries]) => [key, entries.length]));
  addCabinet(windCabinet);
  for (const [key, entries] of Object.entries(cabinetParts)) {
    for (const entry of entries.slice(windStart[key])) {
      entry.position = windPoint(...entry.position);
      entry.rotation = entry.rotation ?? [0, 0, 0];
      entry.rotation[1] += windAngle;
    }
  }

  // Microgrid plinth: 1.87 × 1.02 m top, legs at x ±0.83 / z ±0.418;
  // the rear cross-rail is at z=-0.357 and y=0.825. A deeper drawer unit
  // stays in the front half of the clear central bay, below the 0.886 m top.
  addCabinet({ x: 2.54, z: -1.30, width: 0.57, depth: 0.36, height: 0.47, floorY: 0, rows: 3 });

  const allCabinetParts = {
    bodies: cabinetParts.bodies,
    faces: cabinetParts.faces,
    stripes: cabinetParts.stripes,
    handles: cabinetParts.handles,
    holders: cabinetParts.holders,
    wheels: cabinetParts.wheels,
    hubs: cabinetParts.hubs,
  };
  // Geometry and shared materials keep the cabinetry to a small set of draws.
  instances('Ink navy mobile cabinet shells', box, materials.navy, allCabinetParts.bodies);
  instances('Cabinet drawer fronts', box, materials.navyEdge, allCabinetParts.faces);
  instances('Fine copper drawer pinstripes', box, materials.copper, allCabinetParts.stripes);
  instances('Copper pull handles', handleGeo, materials.copper, allCabinetParts.handles);
  instances('Brushed nickel label frames', labelFrameGeo, materials.copper, allCabinetParts.holders);
  instances('Four caster wheels per cabinet', wheelGeo, materials.wheel, allCabinetParts.wheels);
  instances('Caster hubs', hubGeo, materials.wheelHub, allCabinetParts.hubs);

  // Small face plates sit just proud of the holder rails, with text legible at
  // close inspection and materials reused for every drawer in the same tier.
  const drawerLabels = [];
  cabinetParts.holders.forEach(({ position, rotation }) => {
    drawerLabels.push({ position: [position[0], position[1], position[2] + 0.004], rotation });
  });
  instances('Drawer label cards', labelFaceGeo, labels.drawer, drawerLabels);

  function addCarton(x, y, z, width, height, depth, label, tint = materials.carton, rotationY = 0) {
    cartons.bodies.push({ position: [x, y + height / 2, z], scale: [width, height, depth], rotation: [0, rotationY, 0], material: tint });
    cartons.tape.push({ position: [x, y + height + 0.002, z], scale: [width * 0.12, 0.004, depth * 0.97], rotation: [0, rotationY, 0] });
    cartons.labels.push({ position: [x, y + height * 0.55, z + depth / 2 + 0.002], rotation: [0, rotationY, 0], material: labels[label] });
  }

  // Two low stacks flank the Wind cabinet. The boxes stay inside the leg
  // footprint and below the apron; the rear stretcher remains unobstructed.
  const windCartons = [
    [-0.51, 0.002, 0.075, 0.15, 0.12, 0.15, 'passive', materials.carton],
    [-0.51, 0.122, 0.075, 0.15, 0.11, 0.15, 'sensors', materials.cartonLight],
    [0.51, 0.002, 0.075, 0.15, 0.12, 0.15, 'leads', materials.cartonLight],
  ];
  windCartons.forEach(([x, y, z, w, h, d, label, tint]) => {
    const point = windPoint(x, 0, z);
    addCarton(point[0], y, point[2], w, h, d, label, tint, windAngle);
  });

  // Beside the microgrid drawer unit, a tidy tower of labelled component
  // cartons and two laced lead coils adds workshop density without leg contact.
  addCarton(1.96, 0.002, -1.35, 0.22, 0.13, 0.22, 'passive');
  addCarton(1.96, 0.132, -1.35, 0.22, 0.12, 0.22, 'sensors', materials.cartonLight);
  addCarton(3.12, 0.002, -1.35, 0.22, 0.13, 0.22, 'leads', materials.cartonLight);

  const cartonMeshesByMaterial = new Map();
  for (const part of cartons.bodies) {
    if (!cartonMeshesByMaterial.has(part.material)) cartonMeshesByMaterial.set(part.material, []);
    cartonMeshesByMaterial.get(part.material).push(part);
  }
  let index = 0;
  for (const [material, entries] of cartonMeshesByMaterial) instances(`Corrugated parts cartons ${++index}`, box, material, entries);
  instances('Cream carton packing tape', box, materials.tape, cartons.tape);
  for (const material of new Set(cartons.labels.map(part => part.material))) {
    const entries = cartons.labels.filter(part => part.material === material);
    instances('Printed carton labels', labelFaceGeo, material, entries);
  }

  function addCoil(x, z, colorMaterial, radius = 0.061) {
    const points = [];
    const turns = 3.5;
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * turns * Math.PI * 2;
      const r = radius * (0.52 + t * 0.48);
      points.push(new THREE.Vector3(x + Math.cos(angle) * r, 0.009 + t * 0.001, z + Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 84, 0.006, 5, false), colorMaterial);
    mesh.name = 'Coiled instrument cable';
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  addCoil(1.97, -1.72, materials.cable);
  addCoil(3.10, -1.72, materials.cableAccent, 0.052);

  return root;
}
