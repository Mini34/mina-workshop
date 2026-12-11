import * as THREE from '../vendor/three.module.min.js';

function softenTexture(texture, opacity) {
  const source = texture.image;
  if (!source?.width || !source?.height) return texture;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalAlpha = opacity;
  context.drawImage(source, 0, 0);

  const softened = new THREE.CanvasTexture(canvas);
  softened.colorSpace = texture.colorSpace;
  softened.wrapS = texture.wrapS;
  softened.wrapT = texture.wrapT;
  softened.flipY = texture.flipY;
  softened.anisotropy = 4;
  return softened;
}

function mountRecognition(model) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 456;
  const context = canvas.getContext('2d');
  context.fillStyle = '#e9eef7';
  context.fillRect(0, 0, 768, 456);
  context.strokeStyle = '#a7b8d8';
  context.lineWidth = 2;
  context.strokeRect(22, 22, 724, 412);
  context.fillStyle = '#274d99';
  context.font = 'bold 38px system-ui';
  context.fillText('UTEK  /  2026', 64, 111);
  context.font = '116px Georgia, serif';
  context.fillText('3rd place', 54, 267);
  context.font = '37px system-ui';
  context.fillText('Consulting', 64, 353);

  const print = new THREE.CanvasTexture(canvas);
  print.colorSpace = THREE.SRGBColorSpace;
  print.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.54, .91),
    new THREE.MeshBasicMaterial({ map: print, toneMapped: false }));
  sign.name = 'UTEK wall print';
  sign.position.set(-4.36, 2.26, -1.18);
  sign.rotation.y = Math.PI / 2;
  sign.userData.projectLink = 'utek';

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.60, .97, .025),
    new THREE.MeshStandardMaterial({ color: '#827977', roughness: .75 }));
  frame.position.copy(sign.position);
  frame.position.x -= .014;
  frame.rotation.copy(sign.rotation);
  model.add(frame, sign);
}

function addContactShadows(scene, model) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ink = canvas.getContext('2d');
  const falloff = ink.createRadialGradient(64, 64, 16, 64, 64, 64);
  falloff.addColorStop(0, 'rgba(38, 48, 52, .72)');
  falloff.addColorStop(.55, 'rgba(38, 48, 52, .34)');
  falloff.addColorStop(1, 'rgba(38, 48, 52, 0)');
  ink.fillStyle = falloff;
  ink.fillRect(0, 0, 128, 128);
  const contact = new THREE.CanvasTexture(canvas);
  contact.colorSpace = THREE.SRGBColorSpace;

  const footMaterial = new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .68 });
  const benchMaterial = new THREE.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .28 });
  const geometry = new THREE.PlaneGeometry(1, 1);
  function ground(x, z, width, depth, material, height = .003) {
    const print = new THREE.Mesh(geometry, material);
    print.position.set(x, height, z);
    print.scale.set(width, depth, 1);
    print.rotation.x = -Math.PI / 2;
    scene.add(print);
  }

  ground(-1.67, 1.65, 2.55, 1.82, footMaterial);
  ground(-.35, -2.04, 3.55, 1.56, benchMaterial);
  ground(2.54, -1.5, 2.29, 1.52, benchMaterial);
  const position = new THREE.Vector3();
  model.traverse(object => {
    const name = object.name.replaceAll('_', ' ');
    if (/leveling foot|(?:Mechanical concept table|CAN diagnostic side desk|Power return desk) leg/.test(name)) {
      object.getWorldPosition(position);
      ground(position.x, position.z, .27, .27, footMaterial);
    } else if (/^Mecanum wheel .* rubber core/.test(name)) {
      object.getWorldPosition(position);
      ground(position.x, position.z, .20, .24, footMaterial, .353);
    }
  });
}

function addBenchScale(model) {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 115;
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#c6cdcf';
  ink.fillRect(0, 0, 800, 115);
  ink.fillStyle = '#4f5b5e';
  ink.fillRect(0, 6, 800, 3);
  ink.font = '20px system-ui';
  for (let mark = 0; mark <= 40; mark++) {
    const x = 22 + mark * 18.8;
    ink.fillRect(x, 9, 2, mark % 5 === 0 ? 43 : 23);
    if (mark % 10 === 0) ink.fillText(String(mark), x, 84);
  }
  const marks = new THREE.CanvasTexture(canvas);
  marks.colorSpace = THREE.SRGBColorSpace;
  marks.anisotropy = 4;
  const scale = new THREE.Mesh(new THREE.PlaneGeometry(.44, .063),
    new THREE.MeshStandardMaterial({ map: marks, roughness: .52, metalness: .25 }));
  scale.name = 'Steel bench ruler';
  scale.position.set(-1.46, .943, -1.634);
  scale.rotation.x = -Math.PI / 2;
  model.add(scale);
}

// Recolor the loaded copy so the Blender source and its textures stay editable.
export function styleWorkshop({ renderer, scene, model, lights }) {
  renderer.toneMappingExposure = 1.03;
  scene.background = new THREE.Color('#e8e5dd');
  scene.environmentIntensity = .55;

  lights.hemi.color.set('#f5f5ed');
  lights.hemi.groundColor.set('#aaa79b');
  // Daylight comes from the window wall; the broad sky fill keeps the room
  // legible while the key gives the exhibits and their supports form.
  lights.hemi.intensity = 1.02;
  lights.warmKey.color.set('#fff1db');
  lights.warmKey.intensity = 2.65;
  lights.warmKey.position.set(-2.8, 3.0, -6.3);
  lights.warmKey.target.position.set(-.5, .2, .5);
  scene.add(lights.warmKey.target);
  lights.warmKey.shadow.mapSize.set(2048, 2048);
  lights.warmKey.shadow.normalBias = .006;
  lights.warmKey.shadow.bias = -.00025;
  lights.warmKey.shadow.radius = 2;
  lights.coolEdge.color.set('#d5e8f1');
  lights.coolEdge.intensity = .7;
  lights.taskLight.color.set('#fff0d8');
  lights.taskLight.intensity = 14;
  lights.cyanPractical.color.set('#c3e5df');
  lights.cyanPractical.intensity = 7;

  // A focused pool on the instrument work surface, separate from the window
  // key. It does not cast a second shadow map on low-power mobile devices.
  const benchSpot = new THREE.SpotLight('#ffe6bf', 16, 5.5, .62, .72, 2);
  benchSpot.name = 'Instrument bench task light';
  benchSpot.position.set(-1.0, 3.05, -1.25);
  benchSpot.target.position.set(-.9, .95, -2.0);
  scene.add(benchSpot, benchSpot.target);
  for (const [x, height, z, aimX, aimZ] of [[-3.88, 1.74, .04, -3.64, .30], [-2.80, 1.74, -1.23, -2.63, -1.05], [4.37, 1.74, .77, 3.90, .53]]) {
    const task = new THREE.SpotLight('#ffe5c4', 9, 2.45, .63, .8, 2);
    task.position.set(x, height, z);
    task.target.position.set(aimX, .93, aimZ);
    scene.add(task, task.target);
  }

  const palette = [
    [/Warm mineral plaster/i, '#f2eadc', .89, 0, .37],
    [/Smoke gray concrete/i, '#dbd4ca', .83, 0, .49],
    [/Rift.sawn birch|Birch exposed/i, '#e4c7a5', .69, 0],
    [/Blue.black powder coat/i, '#344957', .65, .12],
    [/Cerulean drawer face/i, '#3a7273', .64, .08],
    [/Workbench mat/i, '#416b69', .85, 0],
  ];

  const seen = new Set();
  model.traverse(object => {
    if (!object.isMesh || !object.material) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (seen.has(material)) continue;
      seen.add(material);
      const match = palette.find(([pattern]) => pattern.test(material.name));
      if (!match) continue;
      const [, color, roughness, metalness, textureStrength] = match;
      material.color.set(color);
      material.roughness = roughness;
      material.metalness = metalness;
      if (material.map && textureStrength) material.map = softenTexture(material.map, textureStrength);
      material.needsUpdate = true;
    }
  });

  addBenchScale(model);
  addContactShadows(scene, model);
}
