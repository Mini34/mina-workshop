/** Add a few tactile, low-profile studio details to the authored showroom GLB. */
export function addBenchDetails({ THREE, model }) {
  if (!THREE || !model) throw new Error('addBenchDetails requires THREE and a loaded model.');

  const root = new THREE.Group();
  root.name = 'Bench details';
  model.add(root);

  const mat = (name, color, roughness = 0.55, metalness = 0, emissive = null) => new THREE.MeshStandardMaterial({
    name, color, roughness, metalness,
    ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity: 1.6 } : {}),
  });
  const materials = {
    ceramic: mat('Warm ivory ceramic', 0xe4d5b9, 0.28),
    coffee: mat('Coffee', 0x4b281b, 0.2),
    navy: mat('Notebook blue cloth', 0x233e4a, 0.8),
    paper: mat('Notebook cream paper', 0xe9e1cf, 0.85),
    ink: mat('Graphite pencil and diagram ink', 0x354149, 0.68),
    brass: mat('Lamp brass', 0xa87945, 0.3, 0.7),
    bulb: mat('Warm lamp filament glass', 0xffd08a, 0.22, 0, 0xffa938),
    pencil: mat('Ochre cedar pencil', 0xd5a457, 0.62),
    lead: mat('Pencil graphite', 0x353a3a, 0.4),
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const lineMat = materials.ink;
  const addMesh = (geometry, material, position, scale = null, name = '') => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.copy(position);
    if (scale) mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const line = (points, radius = 0.0022, material = lineMat, name = 'Notebook sketch') => {
    const curve = new THREE.CatmullRomCurve3(points.map(p => v(...p)), false, 'centripetal');
    const mesh = addMesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 4), radius, 5, false), material, v(0, 0, 0), null, name);
    mesh.castShadow = false;
    return mesh;
  };
  const worldBox = object => {
    object.updateWorldMatrix(true, false);
    const bounds = new THREE.Box3().setFromObject(object);
    return bounds;
  };
  const findObject = name => {
    let result;
    model.traverse(object => { if (!result && (object.userData.name ?? object.name).replaceAll('_', ' ') === name) result = object; });
    return result;
  };
  const lampLights = [];
  for (const [name, fallback] of [
    ['Electronics side lamp shade', [-2.8, 1.79, -1.23]],
    ['Mechanical task lamp shade', [-3.88, 1.79, 0.04]],
    ['Power task lamp shade', [4.48, 1.79, 0.77]],
  ]) {
    const shade = findObject(name);
    const shadePoint = shade ? shade.getWorldPosition(v(0, 0, 0)) : v(...fallback);
    const center = shadePoint.clone().add(v(0, -0.075, 0));
    const bulb = addMesh(new THREE.SphereGeometry(0.027, 12, 8), materials.bulb, center, null, `${name} exposed bulb`);
    const trim = addMesh(new THREE.CylinderGeometry(0.019, 0.021, 0.024, 12), materials.brass,
      center.clone().add(v(0, 0.022, 0)), null, `${name} bulb socket`);
    trim.castShadow = false;
    for (const part of [shade, bulb, trim]) {
      if (part) part.userData.workshopAction = 'light';
    }
    const light = new THREE.PointLight(0xffbd72, 0, 1.8, 2);
    light.name = `${name} warm pool`;
    light.position.copy(center).add(v(0, -0.06, 0));
    light.castShadow = false;
    root.add(light);
    lampLights.push(light);
  }

  // The desk's upper surface is read from its actual GLB mesh bounds to keep
  // the props registered to the authored model if its dimensions change.
  const desk = findObject('Power return desk top');
  const deskBox = desk ? worldBox(desk) : new THREE.Box3(v(3.62, 0.89, -0.43), v(4.34, 0.95, 1.39));
  const topY = deskBox.max.y + 0.006;

  // A small field notebook with a hand-drawn circuit trace and two pencils,
  // kept low at the outer end of the power desk.
  const book = v(4.055, topY + 0.012, 0.88);
  const cover = addMesh(box, materials.navy, book, [0.31, 0.025, 0.38], 'Open field notebook cover');
  cover.rotation.y = -0.12;
  const page = addMesh(box, materials.paper, book.clone().add(v(0, 0.014, 0)), [0.285, 0.004, 0.35], 'Notebook page');
  page.rotation.y = -0.12;
  // Circuit symbols are understated, fine graphite marks on the page.
  line([[3.97, topY + 0.031, 0.78], [4.04, topY + 0.031, 0.78], [4.04, topY + 0.031, 0.84], [4.12, topY + 0.031, 0.84]], .0017, lineMat, 'Notebook circuit sketch');
  line([[3.98, topY + 0.031, 0.92], [4.08, topY + 0.031, 0.92], [4.08, topY + 0.031, 0.99], [4.16, topY + 0.031, 0.99]], .0015, lineMat, 'Notebook signal sketch');
  for (let i = 0; i < 4; i++) {
    const y = topY + 0.032;
    const z = 0.79 + i * 0.055;
    const rule = addMesh(box, materials.ink, v(4.14, y, z), [0.042 - i * 0.003, 0.0012, 0.0012], 'Notebook writing rule');
    rule.rotation.y = -0.12;
    rule.castShadow = false;
  }
  const pencilGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.30, 8);
  const tipGeo = new THREE.ConeGeometry(0.006, 0.022, 8);
  for (const [x, z, angle] of [[3.79, 0.31, -0.12], [3.87, 0.35, 0.08]]) {
    const pencil = addMesh(pencilGeo, materials.pencil, v(x, topY + 0.012, z), null, 'Short cedar pencil');
    pencil.rotation.set(Math.PI / 2, 0, angle);
    const tip = addMesh(tipGeo, materials.lead, v(x + Math.sin(angle) * 0.155, topY + 0.012, z + Math.cos(angle) * 0.155), null, 'Pencil graphite tip');
    tip.rotation.set(Math.PI / 2, angle, 0);
  }

  // A small wheel-thrown mug sits at the free front corner, clear of screens.
  const mugCenter = v(4.14, topY + 0.086, 0.08);
  const mugProfile = [
    new THREE.Vector2(0.043, 0), new THREE.Vector2(0.052, 0.014),
    new THREE.Vector2(0.061, 0.105), new THREE.Vector2(0.058, 0.112),
    new THREE.Vector2(0.047, 0.108), new THREE.Vector2(0.049, 0.096),
    new THREE.Vector2(0.040, 0.018), new THREE.Vector2(0, 0.018),
  ];
  addMesh(new THREE.LatheGeometry(mugProfile, 20), materials.ceramic, mugCenter, null, 'Stoneware engineering mug');
  addMesh(new THREE.CircleGeometry(0.047, 20), materials.coffee,
    mugCenter.clone().add(v(0, 0.101, 0)), null, 'Coffee surface');
  const handle = addMesh(new THREE.TorusGeometry(0.034, 0.008, 7, 16), materials.ceramic,
    mugCenter.clone().add(v(0.062, 0.054, 0)), null, 'Mug handle');
  handle.rotation.y = Math.PI / 2;

  // One restrained lead loop adds a soft cable silhouette beside the mug.
  const cableMat = mat('Bench lead warm graphite', 0x202b31, 0.42, 0.18);
  const loop = new THREE.CatmullRomCurve3([
    v(3.72, topY + 0.01, 0.11), v(3.68, topY + 0.012, 0.24),
    v(3.75, topY + 0.014, 0.34), v(3.86, topY + 0.012, 0.30),
    v(3.88, topY + 0.01, 0.19), v(3.79, topY + 0.01, 0.16),
  ], true, 'centripetal');
  const cable = addMesh(new THREE.TubeGeometry(loop, 36, 0.006, 5, true), cableMat, v(0, 0, 0), null, 'Coiled test lead');
  cable.castShadow = false;

  function setNight(isNight) {
    const intensity = isNight ? 0.8 : 0;
    for (const light of lampLights) light.intensity = intensity;
    materials.bulb.emissiveIntensity = isNight ? 2.2 : 0.45;
  }

  return { setNight };
}
