function studioTexture(THREE, width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function maplePanels(ctx, width, height) {
  for (let panel = 0; panel < 18; panel++) {
    const left = Math.floor(panel * width / 18);
    const span = Math.floor((panel + 1) * width / 18) - left;
    const base = 53 + Math.sin(panel * 7.1) * 3.5;
    const color = ctx.createLinearGradient(left, 0, left + span, 0);
    color.addColorStop(0, `hsl(31 40% ${base - 6}%)`);
    color.addColorStop(.14, `hsl(34 44% ${base + 10}%)`);
    color.addColorStop(.86, `hsl(32 42% ${base + 5}%)`);
    color.addColorStop(1, `hsl(30 35% ${base - 5}%)`);
    ctx.fillStyle = color;
    ctx.fillRect(left, 0, span, height);
    ctx.fillStyle = '#4a342b';
    ctx.fillRect(left, 0, 1.4, height);
    ctx.lineWidth = 1;
    for (let line = 5; line < span - 4; line += 4) {
      const bend = Math.sin((left + line) * 7.4) * 4;
      ctx.strokeStyle = line % 3 ? '#51322023' : '#fff1c731';
      ctx.beginPath();
      ctx.moveTo(left + line, 0);
      ctx.bezierCurveTo(left + line + bend, height * .34, left + line - bend, height * .66, left + line, height);
      ctx.stroke();
    }
  }
}

function wovenRug(ctx, width, height) {
  ctx.roundRect(2, 2, width - 4, height - 4, 16);
  ctx.clip();
  ctx.fillStyle = '#cbb495';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#756d62';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(20, 20, width - 40, height - 40, 10);
  ctx.roundRect(28, 28, width - 56, height - 56, 7);
  ctx.stroke();
  for (let y = 0; y < height; y += 2) {
    ctx.fillStyle = y % 6 === 0 ? '#fff4d631' : '#4f35201b';
    ctx.fillRect(0, y, width, 1);
  }
  for (let x = 0; x < width; x += 3) {
    ctx.fillStyle = x % 9 === 0 ? '#fff4d641' : '#4f35201b';
    const offset = Math.abs(Math.round(Math.sin(x) * 18));
    for (let y = offset; y < height; y += 13) ctx.fillRect(x, y, 1, 8);
  }
}

function addWindowPlant(THREE, group) {
  const planter = new THREE.Group();
  planter.name = 'Rubber plant in a glazed clay pot';
  planter.position.set(-3.97, 0, 1.40);
  group.add(planter);
  const clay = new THREE.MeshStandardMaterial({ color: '#ae7756', roughness: .56 });
  const soil = new THREE.MeshStandardMaterial({ color: '#453127', roughness: .96 });
  const stems = new THREE.MeshStandardMaterial({ color: '#596044', roughness: .81 });
  const leafColors = ['#426441', '#2f5545', '#456744'].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: .55, side: THREE.DoubleSide }));
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.205, .145, .35, 24), clay);
  pot.position.y = .18;
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(.215, .213, .036, 24), clay);
  lip.position.y = .344;
  const top = new THREE.Mesh(new THREE.CircleGeometry(.185, 24), soil);
  top.rotation.x = -Math.PI / 2;
  top.position.y = .364;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.009, .014, .73, 8), stems);
  trunk.position.y = .70;
  pot.receiveShadow = true;
  planter.add(pot, lip, top, trunk);

  const outline = new THREE.Shape();
  outline.moveTo(0, 0);
  outline.bezierCurveTo(.09, .09, .14, .26, 0, .37);
  outline.bezierCurveTo(-.14, .26, -.09, .09, 0, 0);
  const shape = new THREE.ShapeGeometry(outline, 9);
  const points = shape.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const t = points.getY(i) / .37;
    points.setZ(i, Math.sin(t * Math.PI) * .055 - Math.abs(points.getX(i)) * .38);
  }
  shape.computeVertexNormals();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 13; i++) {
    const turn = i * 2.40;
    const height = i / 12;
    const direction = new THREE.Vector3(Math.cos(turn), .28 + height * 1.1, Math.sin(turn)).normalize();
    const leaf = new THREE.Mesh(shape, leafColors[i % leafColors.length]);
    leaf.position.y = .44 + height * .61;
    leaf.quaternion.setFromUnitVectors(up, direction);
    leaf.scale.setScalar(.74 + .34 * Math.sin(height * Math.PI));
    planter.add(leaf);
  }
}

export function styleQualityInterior({ THREE, renderer, scene, lights }) {
  renderer.toneMappingExposure = 1.07;
  lights.hemi.color.set('#fff3e5');
  lights.hemi.groundColor.set('#a08b73');
  lights.hemi.intensity = 1.12;
  lights.warmKey.color.set('#ffe8cc');
  lights.taskLight.color.set('#ffdfbd');
  lights.cyanPractical.intensity = 5.2;

  const plaster = new THREE.MeshStandardMaterial({ color: '#eadcc6', roughness: .91 });
  const oak = new THREE.MeshStandardMaterial({ color: '#98714d', roughness: .73 });
  const bronze = new THREE.MeshStandardMaterial({ color: '#8c7960', roughness: .52, metalness: .24 });
  const panels = new THREE.MeshStandardMaterial({
    map: studioTexture(THREE, 1536, 288, maplePanels),
    roughness: .78,
  });
  scene.traverse(object => {
    if (!object.isMesh) return;
    const name = (object.userData.name ?? object.name).replaceAll('_', ' ');
    if (/^(Roof deck|Runtime front ceiling continuation)/.test(name)) object.material = plaster;
    if (/^(Window mullion|Glazing header|Thin glazing transom|Pendant housing)/.test(name)) object.material = bronze;
    if (/^(Exposed ceiling beam|Wall bearing trim|.*wall skirting|Rear floor skirting)/.test(name)) object.material = oak;
    if (name.startsWith('Exposed ceiling beam')) object.position.y += .075;
    if (name.startsWith('Pendant suspension')) object.visible = false;
    if (/^(Pendant housing|Recessed frosted light)/.test(name)) {
      object.position.y += .655;
      object.position.z += .32;
    }
  });

  const fixtures = new THREE.Group();
  fixtures.name = 'Oak wall paneling and studio furnishings';
  scene.add(fixtures);
  function panelWall(x, z, angle, width) {
    const wall = new THREE.Group();
    wall.position.set(x, .66, z);
    wall.rotation.y = angle;
    const field = new THREE.Mesh(new THREE.PlaneGeometry(width, .93), panels);
    field.receiveShadow = true;
    wall.add(field);
    for (const [height, depth, thickness] of [[.479, .068, .047], [-.477, .043, .029]]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(width + .015, thickness, depth), oak);
      rail.position.set(0, height, -.004);
      wall.add(rail);
    }
    fixtures.add(wall);
  }
  panelWall(.07, -2.707, 0, 8.76);
  panelWall(-4.356, 1.28, Math.PI / 2, 7.89);
  panelWall(4.496, 1.28, -Math.PI / 2, 7.89);

  const rugMap = studioTexture(THREE, 896, 608, wovenRug);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.69, 2.50),
    new THREE.MeshStandardMaterial({ map: rugMap, roughness: 1, alphaTest: .55 }));
  rug.name = 'Woven area rug';
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-1.54, .002, 1.85);
  rug.receiveShadow = true;
  fixtures.add(rug);
  addWindowPlant(THREE, fixtures);

  for (const [x, z] of [[-2.8, 1.25], [2.4, 1.0]]) {
    const fill = new THREE.PointLight('#ffe4c4', 1.4, 6.0, 2);
    fill.name = 'Soft warm ceiling fill';
    fill.position.set(x, 3.35, z);
    scene.add(fill);
  }
}
