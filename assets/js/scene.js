import * as THREE from '../vendor/three.module.min.js';

const STATIONS = {
  aries: { x: -4.55, labelHeight: 2.55 },
  pico: { x: -2.28, labelHeight: 1.1 },
  microgrid: { x: 0, labelHeight: 3.12 },
  quality: { x: 2.28, labelHeight: 1.12 },
  can: { x: 4.55, labelHeight: 2.18 },
};

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

function makeWorkshopTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  // Maple butcher-block: warm base, long fine grain and occasional join lines.
  // This map is dedicated to the worktops, so keep it bright enough to survive
  // the ACES lighting and remain distinct from the charcoal room shell.
  ctx.fillStyle = '#b58350';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(74,43,24,.15)';
    ctx.fillRect(0, y, 512, 2);
    ctx.fillStyle = 'rgba(246,207,151,.12)';
    ctx.fillRect(0, y + 3, 512, 2);
  }
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 4 ? 'rgba(255,224,170,.055)' : 'rgba(66,39,21,.085)';
    ctx.fillRect(x, y, Math.random() * 16 + 2, Math.random() * 1.2 + 0.25);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function makeTextTexture(title, subtitle, accent = '#d8b779') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#171a1b'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = accent; g.fillRect(0, 0, 7, c.height);
  g.fillStyle = '#f2eee5'; g.font = '600 28px Arial, sans-serif';
  g.fillText(title, 28, 52);
  g.fillStyle = '#9d9e99'; g.font = '16px monospace';
  g.fillText(subtitle, 29, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWorkshop({ mount, onPositions = () => {}, onInteraction = () => {} }) {
  if (!mount) throw new Error('createWorkshop requires a mount element.');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#171b1d');
  scene.fog = new THREE.Fog('#171b1d', 15, 32);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.setSize(Math.max(mount.clientWidth, 1), Math.max(mount.clientHeight, 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  mount.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 80);
  const target = new THREE.Vector3(0, 1.48, -0.45);
  let yaw = 0;
  let pitch = 0.15;
  let radius = 11.8;
  const cameraGoal = { yaw, pitch, radius, target: target.clone() };
  const updateCamera = () => {
    const cp = Math.cos(pitch);
    camera.position.set(
      target.x + radius * Math.sin(yaw) * cp,
      target.y + radius * Math.sin(pitch),
      target.z + radius * Math.cos(yaw) * cp,
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  updateCamera();

  const mat = (color, roughness = 0.78, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const dark = mat('#252a2b', 0.86);
  const metal = mat('#505758', 0.36, 0.72);
  const black = mat('#121516', 0.42, 0.18);
  const wood = new THREE.MeshStandardMaterial({ color: '#ffffff', map: makeWorkshopTexture(), roughness: 0.66 });
  const rubber = mat('#181b1c', 0.93);
  const cream = mat('#e9ddbf', 0.54);
  const green = mat('#3fae83', 0.43, 0.1);
  const red = mat('#d84c3d', 0.45, 0.06);
  const blue = mat('#3585c4', 0.46, 0.08);
  const gold = mat('#d6a756', 0.46, 0.1);

  const hemi = new THREE.HemisphereLight('#b7d9d6', '#202d32', 1.05);
  scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffe0b1', 3.6);
  key.position.set(-5, 10, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -11; key.shadow.camera.right = 11;
  key.shadow.camera.top = 9; key.shadow.camera.bottom = -7;
  key.shadow.bias = -0.00045;
  scene.add(key);
  const fill = new THREE.PointLight('#55c9c5', 27, 15, 2);
  fill.position.set(4.2, 4.5, 0.4); scene.add(fill);
  const warm = new THREE.PointLight('#ff9855', 20, 12, 2);
  warm.position.set(-4.3, 3.6, 0.1); scene.add(warm);

  const box = (w, h, d, material, x, y, z, opts = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.cast !== false;
    mesh.receiveShadow = opts.receive !== false;
    if (opts.parent) opts.parent.add(mesh); else scene.add(mesh);
    return mesh;
  };
  const cylinder = (rTop, rBot, h, material, x, y, z, segments = 18, rotation = null, parent = scene) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segments), material);
    mesh.position.set(x, y, z);
    if (rotation) mesh.rotation.set(rotation.x || 0, rotation.y || 0, rotation.z || 0);
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const sphere = (r, material, x, y, z, parent = scene) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), material);
    mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh;
  };
  const label = (text, sub, x, y, z, w = 2.05, h = 0.51, accent) => {
    const texture = makeTextTexture(text, sub, accent);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
    panel.position.set(x, y, z); scene.add(panel); return panel;
  };

  // Room shell: warm concrete floor, charcoal acoustic wall, ribbed side returns.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(25, 9), mat('#263033', 0.91));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.04, -1.85); floor.receiveShadow = true; scene.add(floor);
  const wall = box(25, 8.4, 0.22, dark, 0, 4.1, -4.5, { cast: false });
  for (let i = -12; i <= 12; i++) box(0.045, 7.7, 0.06, mat('#343a3a', 0.93), i, 4.1, -4.36, { cast: false });
  box(25, 0.16, 0.24, mat('#9a7950', 0.42, 0.12), 0, 7.55, -4.34, { cast: false });
  // Ceiling light troughs and practical task lamps.
  for (const x of [-4.5, 0, 4.5]) {
    box(2.5, 0.07, 0.24, mat('#e9d7ad', 0.3, 0), x, 7.55, -1.8, { cast: false });
    const lamp = new THREE.PointLight('#ffe3b6', 12, 7, 2);
    lamp.position.set(x, 6.9, -0.8); scene.add(lamp);
  }
  // Wall service rail, outlets, cable hooks, and a few wall panels.
  box(20, 0.12, 0.13, metal, 0, 3.62, -4.22, { cast: false });
  for (let x = -8.5; x <= 8.5; x += 1.7) {
    box(0.48, 0.36, 0.12, black, x, 3.25, -4.24);
    box(0.08, 0.14, 0.025, cream, x - 0.1, 3.25, -4.15, { cast: false });
    box(0.08, 0.14, 0.025, cream, x + 0.1, 3.25, -4.15, { cast: false });
  }
  // Back wall heading sign.
  const signTex = makeTextTexture('MINA  /  ELECTRICAL ENGINEERING', 'SYSTEMS • ROBOTICS • ENERGY • SIGNALS', '#d7aa68');
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.25, 1.31), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(0, 6.25, -4.31); scene.add(sign);

  // Five continuous maple benches with steel legs, drawers and bench aprons.
  for (let i = 0; i < 5; i++) {
    const x = -4.56 + i * 2.28;
    box(2.17, 0.16, 1.38, wood, x, 1.29, -0.1);
    box(2.03, 0.12, 1.27, wood, x, 1.41, -0.1);
    box(2.02, 0.48, 0.12, mat('#654a36', 0.75), x, 0.98, -0.72);
    box(1.58, 0.045, 0.03, metal, x, 1.1, -0.64, { cast: false });
    for (const dx of [-0.91, 0.91]) for (const z of [-0.62, 0.42]) {
      box(0.1, 1.25, 0.1, metal, x + dx, 0.62, z);
      box(0.28, 0.07, 0.3, black, x + dx, 0.08, z);
    }
    // A small under-bench drawer cabinet and edge clamps.
    box(0.68, 0.65, 0.52, mat('#454b4a', 0.62, 0.14), x + 0.54, 0.64, 0.18);
    for (const yy of [0.48, 0.69, 0.9]) {
      box(0.53, 0.035, 0.03, metal, x + 0.54, yy, -0.09, { cast: false });
      sphere(0.035, gold, x + 0.54, yy + 0.05, -0.07);
    }
    box(0.08, 0.3, 0.12, red, x - 1.02, 1.47, -0.1);
  }

  // ARIES mobile robot: recognizable 4 wheel differential chassis, fork deck,
  // green conveyor rollers and large contrasting competition number plate.
  const ar = new THREE.Group(); ar.position.set(STATIONS.aries.x, 1.5, 0.05); scene.add(ar);
  const arBase = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 0.9), mat('#262c2c', 0.48, 0.28));
  arBase.castShadow = true; ar.add(arBase);
  box(1.23, 0.13, 0.72, mat('#c63f34', 0.5, 0.13), 0, 0.18, 0.02, { parent: ar });
  for (const sx of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.17, 28), rubber);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(sx * 0.77, -0.01, 0.03); wheel.castShadow = true; ar.add(wheel);
    cylinder(0.15, 0.15, 0.185, metal, sx * 0.77, -0.01, 0.03, 18, { z: Math.PI / 2 }, ar);
    const backWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 24), rubber);
    backWheel.rotation.z = Math.PI / 2; backWheel.position.set(sx * 0.77, -0.02, -0.31); backWheel.castShadow = true; ar.add(backWheel);
  }
  box(0.9, 0.18, 0.24, metal, 0, 0.33, 0.42, { parent: ar });
  box(0.95, 0.08, 0.13, green, 0, 0.48, 0.47, { parent: ar });
  for (let i = -3; i <= 3; i++) cylinder(0.045, 0.045, 0.92, mat('#75d4a0', 0.34, 0.2), i * 0.125, 0.48, 0.47, 12, { z: Math.PI / 2 }, ar);
  box(0.94, 0.04, 0.12, metal, 0, 0.37, 0.47, { parent: ar });
  box(0.6, 0.32, 0.045, mat('#d94b3f', 0.38, 0.05), 0, 0.32, -0.477, { parent: ar, cast: false });
  // Number panel and bolts, front-facing toward camera.
  const numberMap = (() => { const c=document.createElement('canvas');c.width=256;c.height=128;const q=c.getContext('2d');q.fillStyle='#c73c32';q.fillRect(0,0,256,128);q.fillStyle='#fff1da';q.font='bold 72px Arial';q.textAlign='center';q.fillText('18444',128,88);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t; })();
  const number = new THREE.Mesh(new THREE.PlaneGeometry(0.59, 0.29), new THREE.MeshBasicMaterial({ map: numberMap }));
  number.position.set(0, 0.32, -0.454); ar.add(number);
  for (const x of [-0.37,0.37]) sphere(0.027, gold, x, 0.32, -0.48, ar);
  for (const x of [-0.48,0.48]) {
    box(0.12, 0.27, 0.12, black, x, 0.35, -0.17, { parent: ar });
    box(0.1, 0.08, 0.1, blue, x, 0.52, -0.17, { parent: ar });
  }
  label('ARIES / 18444', 'MOBILE ROBOTICS', STATIONS.aries.x, 2.35, -0.82, 1.78, 0.44, '#df6a53');

  // Pico station: oversized breadboard, jumper loops, Pico board and a compact meter.
  const picoX = STATIONS.pico.x;
  box(1.37, 0.075, 0.62, mat('#e9e5da', 0.9), picoX, 1.52, -0.06);
  box(0.3, 0.045, 0.43, green, picoX - 0.35, 1.58, -0.04);
  box(0.14, 0.04, 0.15, black, picoX - 0.35, 1.61, -0.04);
  for (let row = 0; row < 4; row++) for (let col = 0; col < 12; col++) {
    cylinder(0.018,0.018,0.01,row<2?red:blue,picoX-0.59+col*0.095,1.568,-0.25+row*0.12,8,null,scene);
  }
  // Curved jumper wires as tube paths, alternating vivid signal colors.
  for (let i=0;i<7;i++) {
    const x = picoX - 0.48 + i*0.15;
    const points = [new THREE.Vector3(x,1.65,-0.26),new THREE.Vector3(x+0.03,1.88,-0.14),new THREE.Vector3(x+0.09,1.89,0.04),new THREE.Vector3(x+0.12,1.64,0.19)];
    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve,14,0.014,5,false), [red,blue,gold,green][i%4]); scene.add(tube);
  }
  // Multimeter at rear with display, rotary selector and probes.
  box(0.56, 0.52, 0.2, mat('#e4c64a',0.48), picoX+0.55,1.78,-0.34);
  box(0.42, 0.16, 0.025, black, picoX+0.55,1.88,-0.225,{cast:false});
  box(0.3,0.1,0.014,mat('#8dc6a2',0.42),picoX+0.55,1.89,-0.207,{cast:false});
  cylinder(0.075,0.075,0.035,black,picoX+0.55,1.7,-0.2,20,{x:Math.PI/2});
  sphere(0.025,red,picoX+0.45,1.53,-0.18); sphere(0.025,black,picoX+0.65,1.53,-0.18);
  for (let i=0;i<3;i++) box(0.05,0.1,0.12,mat('#b6b8b3',0.36,0.2),picoX-0.55+i*0.14,1.61,0.18);
  label('PICO / EMBEDDED', 'SENSORS + FIRMWARE', picoX, 2.52, -0.75, 1.78,0.44,'#64bba1');

  // Microgrid station: inverter cabinet, battery stack, PV tile and readable energy display.
  const mgX = STATIONS.microgrid.x;
  box(0.62,0.95,0.47,mat('#c7c7bd',0.58,0.12),mgX-0.57,1.91,-0.05);
  box(0.42,0.22,0.03,black,mgX-0.57,2.18,0.202,{cast:false});
  box(0.3,0.08,0.016,mat('#74c6a4',0.35),mgX-0.57,2.18,0.222,{cast:false});
  for (let i=0;i<4;i++) box(0.44,0.19,0.41,mat(i%2?'#58615c':'#49534f',0.62,0.16),mgX+0.48,1.69+i*0.205,-0.05);
  for (let i=0;i<4;i++) box(0.15,0.045,0.025,green,mgX+0.48,1.64+i*0.205,0.164,{cast:false});
  // Little solar panel on a tilt stand.
  const pv = new THREE.Mesh(new THREE.BoxGeometry(0.62,0.05,0.46),mat('#243c54',0.33,0.35));
  pv.position.set(mgX+0.48,2.47,-0.06); pv.rotation.x=-0.2; pv.castShadow=true; scene.add(pv);
  for(let i=0;i<4;i++) box(0.018,0.01,0.43,mat('#8ba5b1',0.32,0.25),mgX+0.26+i*0.145,2.5,-0.06,{cast:false});
  for (const x of [mgX-0.68,mgX+0.68]) cylinder(0.034,0.034,0.3,metal,x,1.58,0.32,12);
  label('MICROGRID / STORAGE', 'INVERTER • BATTERY • PV', mgX, 2.88, -0.88, 2.0,0.46,'#d3a44f');

  // Power quality station: compact oscilloscope with bezel, graticule, wave traces,
  // controls, function generator, and coiled test lead.
  const qx = STATIONS.quality.x;
  box(1.03,0.73,0.48,mat('#59615e',0.46,0.18),qx,1.91,-0.03);
  box(0.66,0.43,0.035,black,qx-0.1,1.99,0.224,{cast:false});
  const screenCanvas=document.createElement('canvas');screenCanvas.width=512;screenCanvas.height=320;
  const sc=screenCanvas.getContext('2d');sc.fillStyle='#102027';sc.fillRect(0,0,512,320);
  sc.strokeStyle='rgba(165,196,188,.25)';sc.lineWidth=1;
  for(let x=0;x<=512;x+=51.2){sc.beginPath();sc.moveTo(x,0);sc.lineTo(x,320);sc.stroke();}
  for(let y=0;y<=320;y+=40){sc.beginPath();sc.moveTo(0,y);sc.lineTo(512,y);sc.stroke();}
  sc.strokeStyle='#73e0b0';sc.lineWidth=5;sc.beginPath();
  for(let x=0;x<512;x++){const y=160+67*Math.sin(x*.033)+25*Math.sin(x*.066); if(!x)sc.moveTo(x,y);else sc.lineTo(x,y);}sc.stroke();
  sc.strokeStyle='rgba(235,171,85,.9)';sc.lineWidth=3;sc.beginPath();
  for(let x=0;x<512;x++){const y=160+45*Math.sin(x*.016+0.8); if(!x)sc.moveTo(x,y);else sc.lineTo(x,y);}sc.stroke();
  const scopeTex=new THREE.CanvasTexture(screenCanvas);scopeTex.colorSpace=THREE.SRGBColorSpace;
  const scopeScreen=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.39),new THREE.MeshBasicMaterial({map:scopeTex}));scopeScreen.position.set(qx-0.1,2.0,0.246);scene.add(scopeScreen);
  for(let i=0;i<4;i++) cylinder(0.045,0.045,0.045,[gold,blue,cream,green][i],qx+0.39,2.13-i*.15,0.25,14,{x:Math.PI/2});
  box(0.63,0.39,0.32,mat('#353c3b',0.45,0.2),qx+0.72,1.66,-0.15);
  box(0.43,0.12,0.02,black,qx+0.72,1.73,0.021,{cast:false});
  cylinder(0.055,0.055,0.04,red,qx+0.58,1.58,0.03,16,{x:Math.PI/2});
  // Coiled flexible test lead.
  const coilPts=[];for(let i=0;i<=72;i++){const a=i*Math.PI*2/24;coilPts.push(new THREE.Vector3(qx+0.42+0.13*Math.cos(a),1.54+0.13*Math.sin(a),0.24+i*0.002));}
  const coil=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts),160,0.012,5,false),red);scene.add(coil);
  label('POWER QUALITY', 'TRANSIENTS • HARMONICS', qx, 2.78,-0.83,1.83,0.45,'#9a93e4');

  // CAN bench: two node enclosures, termination switch, transceiver boards, cable and analyzer.
  const cx = STATIONS.can.x;
  for(const x of [cx-0.45,cx+0.45]){
    box(0.55,0.31,0.39,mat('#d5d0c3',0.61,0.12),x,1.66,-0.02);
    box(0.34,0.035,0.23,green,x,1.84,-0.02);
    box(0.12,0.07,0.07,black,x,1.89,-0.02);
    for(let i=0;i<3;i++) cylinder(0.02,0.02,0.05,metal,x-0.18+i*0.18,1.66,0.2,10,{x:Math.PI/2});
    for(let i=0;i<3;i++) sphere(0.025,[red,gold,green][i],x-0.14+i*0.14,1.84,0.12);
  }
  const canCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(cx-0.6,1.63,0.25),new THREE.Vector3(cx-0.3,1.42,0.44),new THREE.Vector3(cx,1.42,0.44),new THREE.Vector3(cx+0.3,1.5,0.4),new THREE.Vector3(cx+0.6,1.63,0.25)
  ]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(canCurve,44,0.024,7,false),mat('#333b3a',0.48,0.12)));
  box(0.34,0.52,0.17,mat('#353b3b',0.45,0.22),cx,1.76,-0.33);
  box(0.23,0.13,0.02,black,cx,1.88,-0.23,{cast:false});
  box(0.14,0.07,0.012,mat('#77c6a1'),cx,1.88,-0.215,{cast:false});
  label('CAN / NETWORKS', 'BUS • NODES • ANALYSIS', cx, 2.57,-0.79,1.78,0.45,'#e29b52');

  // Hanging cable reels, safety stripe, clipped schematics and small wall indicators.
  for(let i=0;i<4;i++){
    const x=-6.8+i*4.5;
    cylinder(0.19,0.19,0.12,mat('#383d3c',0.55,0.2),x,3.96,-4.1,22,{x:Math.PI/2});
    cylinder(0.07,0.07,0.14,gold,x,3.96,-4.1,16,{x:Math.PI/2});
    box(0.03,0.88,0.025,mat('#ad744a',0.55),x,3.46,-4.04,{cast:false});
  }
  // Small amber status lights add rhythm to the long equipment wall.
  for(let x=-8.3;x<=8.3;x+=0.55) sphere(0.018,x%1.1<0.1?gold:mat('#618b78'),x,7.53,-1.8);
  // Floor safety line beneath the working edge.
  box(12.3,0.008,0.055,mat('#b88b43',0.75),0,0.008,0.97,{cast:false});

  const targetMeshes=[];
  for (const [id, p] of Object.entries(STATIONS)) {
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.2), new THREE.MeshBasicMaterial({ transparent:true, opacity:0, depthWrite:false, side:THREE.DoubleSide }));
    hit.position.set(p.x,1.7,-0.52); hit.userData.station=id; scene.add(hit); targetMeshes.push(hit);
  }
  const raycaster=new THREE.Raycaster();
  const pointer=new THREE.Vector2();
  const projectPositions=()=>{
    const out={};
    for(const [id,p] of Object.entries(STATIONS)){
      const v=new THREE.Vector3(p.x,p.labelHeight,-0.5).project(camera);
      out[id]={x:clamp((v.x+1)*0.5,0,1),y:clamp((1-v.y)*0.5,0,1),visible:v.z>-1&&v.z<1&&Math.abs(v.x)<1.15&&Math.abs(v.y)<1.15};
    }
    onPositions(out);
  };
  let pointerDown=null;
  let dragging=false;
  let motionEnabled=false;
  let frame=0;
  const onPointerDown=e=>{pointerDown={x:e.clientX,y:e.clientY,yaw,pitch};dragging=false;renderer.domElement.setPointerCapture?.(e.pointerId);};
  const onPointerMove=e=>{
    if(!pointerDown)return;
    const dx=e.clientX-pointerDown.x,dy=e.clientY-pointerDown.y;
    if(Math.abs(dx)+Math.abs(dy)>4)dragging=true;
    if (dragging) {
      yaw = cameraGoal.yaw = clamp(pointerDown.yaw - dx * .004, -.55, .55);
      pitch = cameraGoal.pitch = clamp(pointerDown.pitch + dy * .003, -.04, .52);
      renderScene();
    }
  };
  const onPointerUp=e=>{
    if(pointerDown&&!dragging&&e.type==='pointerup'){
      const rect=renderer.domElement.getBoundingClientRect();
      pointer.x=((e.clientX-rect.left)/rect.width)*2-1;
      pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
      raycaster.setFromCamera(pointer,camera);
      const hit=raycaster.intersectObjects(targetMeshes,false)[0];
      if(hit)onInteraction(hit.object.userData.station);
    }
    pointerDown=null;dragging=false;
  };
  renderer.domElement.addEventListener('pointerdown',onPointerDown);
  renderer.domElement.addEventListener('pointermove',onPointerMove);
  renderer.domElement.addEventListener('pointerup',onPointerUp);
  renderer.domElement.addEventListener('pointercancel',onPointerUp);

  function focus(id){
    const p=STATIONS[id];if(!p)return;
    cameraGoal.target.set(p.x,1.6,-0.38);cameraGoal.yaw=clamp(-p.x*0.035,-0.22,0.22);cameraGoal.pitch=0.27;cameraGoal.radius=12.6;
    requestCamera();
  }
  function reset(){
    cameraGoal.target.set(0,1.48,-0.45);cameraGoal.yaw=0;cameraGoal.pitch=0.15;cameraGoal.radius=11.8;
    requestCamera();
  }
  function look(direction){
    if(direction!==-1&&direction!==1)return;
    cameraGoal.yaw=clamp(cameraGoal.yaw+direction*0.24,-0.55,0.55);
    requestCamera();
  }
  function renderScene() {
    updateCamera();
    renderer.render(scene, camera);
    projectPositions();
  }
  function finishMove() {
    target.copy(cameraGoal.target);
    yaw = cameraGoal.yaw;
    pitch = cameraGoal.pitch;
    radius = cameraGoal.radius;
    renderScene();
  }
  function animate() {
    frame = 0;
    if (!motionEnabled || dragging) return;
    const remaining = target.distanceTo(cameraGoal.target) + Math.abs(yaw - cameraGoal.yaw)
      + Math.abs(pitch - cameraGoal.pitch) + Math.abs(radius - cameraGoal.radius);
    if (remaining < .024) {
      finishMove();
      return;
    }
    const smooth = .12;
    target.lerp(cameraGoal.target, smooth);
    yaw += (cameraGoal.yaw - yaw) * smooth;
    pitch += (cameraGoal.pitch - pitch) * smooth;
    radius += (cameraGoal.radius - radius) * smooth;
    renderScene();
    frame = requestAnimationFrame(animate);
  }
  function requestCamera() {
    if (!motionEnabled) finishMove();
    else if (!frame) frame = requestAnimationFrame(animate);
  }
  function setMotion(enabled) {
    motionEnabled = enabled;
    if (!motionEnabled && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      finishMove();
    }
  }
  function resize() {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = clamp(37 * 1.25 / camera.aspect, 37, 78);
    camera.updateProjectionMatrix();
    renderScene();
  }
  motionEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(mount);
  resize();

  return {
    focus,
    look,
    reset,
    setMotion,
    dispose(){
      cancelAnimationFrame(frame);resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown',onPointerDown);
      renderer.domElement.removeEventListener('pointermove',onPointerMove);
      renderer.domElement.removeEventListener('pointerup',onPointerUp);
      renderer.domElement.removeEventListener('pointercancel',onPointerUp);
      scene.traverse(obj=>{if(obj.geometry)obj.geometry.dispose();if(obj.material){for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){m.map?.dispose();m.dispose();}}});
      renderer.dispose();renderer.domElement.remove();
    }
  };
}
