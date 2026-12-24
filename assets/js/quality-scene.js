import { createCourt } from './aries-court.js';
import { createHighlight } from './workshop-highlight.js';
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { createLightmaps, createReflections } from './workshop-lightmap.js';
import { simulateMicrogrid } from './studio-demos.js';
import { spoolParts } from './studio-safespool.js';
import { addWorkshopGallery, certificateLayout } from './quality-gallery.js';
import { improveWorkshopOutdoors } from './quality-outdoors.js';
import { createBenchVisuals } from './quality-bench-visuals.js';
import { planCameraTravel } from './quality-camera-motion.js';
import { defaultInstrumentState, drawInstrumentDisplay, instrumentScenario } from './quality-instrument-controls.js';
import { createSpoolMotion, drawSpoolDisplay } from './quality-safespool-motion.js';
import { loadWindBench } from './quality-ut-wind-visuals.js';
import { createChalk } from './workshop-chalk.js';

// Sharp enough for a high-density laptop screen. Slower devices drop to a
// smaller buffer while the camera moves and sharpen again when it rests.
const PIXEL_BUDGET = matchMedia('(pointer: coarse)').matches ? 3_600_000 : 5_200_000;
const COURT_PIXEL_BUDGET = 2_250_000;

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const ANCHORS = [
  { id: 'aries', target: 'Target_Aries', view: 'Aries' },
  { id: 'pico', target: 'Target_Pico', view: 'Instrumentation' },
  { id: 'microgrid', target: 'Target_Grid', view: 'Microgrid' },
  { id: 'utwind', target: 'Wind_Anchor', view: 'Converter' },
  { id: 'quality', target: 'Target_Quality', view: 'Quality' },
  { id: 'can', target: 'Target_CAN', view: 'CAN' },
  { id: 'safespool', target: 'Target_SafeSpool', view: 'SafeSpool' },
  { id: 'utek', target: 'Target_UTEK', view: 'UTEK' },
  { id: 'trailhead', target: 'Target_Trailhead', view: 'Trailhead' },
];

/**
 * Load and display the integrated Blender showroom GLB.
 *
 * Callbacks receive normalized mount coordinates ({id: {x, y, visible}}) and
 * a picked project id respectively. `focus` accepts aries, pico, grid/microgrid
 * or the named camera view. `look(-1|1|'left'|'right')` pans one small step.
 */
export async function createShowroom({
  mount, url, certificateImages = {}, onCertificatePick = () => {}, onPositions = () => {}, onPick = () => {}, onBenchControl = () => {},
  onSpoolProgress = () => {}, onResumePick = () => {}, onLightPick = () => {}, onHover = () => {}, portrait, capture = false, night = false,
} = {}) {
  if (!mount) throw new Error('createShowroom requires a mount element.');
  if (!url) throw new Error('createShowroom requires the GLB URL.');

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: Boolean(capture),
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D electrical engineering workshop');
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;outline:none';
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let gltf;
  try {
    gltf = await loader.loadAsync(url);
  } catch (error) {
    renderer.dispose();
    renderer.domElement.remove();
    throw error;
  }
  // A neutral studio lights the practice court and stands in until the room
  // has been photographed for its own reflections.
  const studio = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studioLight = pmrem.fromScene(studio, .025);
  studio.dispose();
  pmrem.dispose();
  scene.background = new THREE.Color('#d9d2c6');
  scene.environment = studioLight.texture;
  scene.add(gltf.scene);
  gltf.scene.updateMatrixWorld(true);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  gltf.scene.traverse(object => {
    for (const map of ['map', 'normalMap', 'roughnessMap']) {
      if (object.material?.[map]) object.material[map].anisotropy = anisotropy;
    }
  });
  const lightmaps = createLightmaps(gltf.scene);
  const reflections = createReflections(renderer, scene);
  const [outdoors, gallery, windBench] = await Promise.all([
    improveWorkshopOutdoors({ THREE, scene }).catch(error => {
      console.warn('Workshop window image unavailable', error);
    }),
    addWorkshopGallery({ THREE, model: gltf.scene, renderer, certificateImages }).catch(error => {
      console.warn('Workshop gallery unavailable', error);
      return undefined;
    }),
    loadWindBench({ THREE, model: gltf.scene, renderer }).catch(error => {
      console.warn('Converter model unavailable', error);
      return undefined;
    }),
    lightmaps.show(night ? 'night' : 'day'),
  ]);

  const bulbs = new Set();
  const fixtures = new Set();
  gltf.scene.traverse(({ material }) => {
    if (material?.name === 'Lamp bulb') bulbs.add(material);
    if (material?.name === 'Warm frosted LED') fixtures.add(material);
    // Lettering has no share of the baked light, so keep it readable at night.
    if (/lettering|screenprint/.test(material?.name)) {
      material.emissive.copy(material.color);
      material.emissiveIntensity = .3;
    }
  });
  let wanted, chalk, greeted = '';
  function light(dark) {
    chalk?.light(dark);
    for (const bulb of bulbs) bulb.emissiveIntensity = dark ? 6 : .35;
    for (const fixture of fixtures) fixture.emissiveIntensity = dark ? 2.6 : 1.5;
    renderer.toneMappingExposure = dark ? 1.38 : 1.16;
    scene.environment = reflections.capture(dark ? 'night' : 'day', () => {
      // A photograph of the sky is far dimmer than the sky. Restore its strength.
      const tone = renderer.toneMapping;
      outdoors?.boost(dark ? 1.2 : 3.4);
      return () => { outdoors?.boost(1); renderer.toneMapping = tone; };
    });
  }
  // Resolves once the room shows the requested light. The other set of images is
  // fetched the first time a visitor asks for it.
  async function setNight(dark, darkness = Number(dark), outage = 0) {
    const key = [dark, darkness, outage].join();
    if (wanted === key) return;
    wanted = key;
    const mode = dark ? 'night' : 'day';
    if (lightmaps.mode !== mode) {
      try { await lightmaps.load(mode); }
      catch (error) {
        console.warn('Workshop lighting unavailable', error);
        if (wanted === key) wanted = undefined;
        return;
      }
      if (disposed || wanted !== key) return;
      await lightmaps.show(mode);
      if (disposed || wanted !== key) return;
    }
    outdoors?.shade(darkness, outage, 1 - darkness);
    light(dark);
    render();
  }

  const importedCameras = new Map();
  for (const c of (gltf.cameras || [])) {
    c.updateWorldMatrix(true, false);
    importedCameras.set(c.name, {
      position: c.getWorldPosition(new THREE.Vector3()),
      quaternion: c.getWorldQuaternion(new THREE.Quaternion()),
      fov: c.isPerspectiveCamera ? c.fov : camera.fov,
    });
  }
  if (!importedCameras.has('Hero')) {
    outdoors?.dispose();
    reflections.dispose();
    lightmaps.dispose();
    studioLight.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    throw new Error('The showroom GLB is missing its Hero camera.');
  }

  const targetObjects = new Map();
  for (const { id, target } of ANCHORS) {
    const object = gltf.scene.getObjectByName(target);
    if (object) targetObjects.set(id, object);
  }
  const displayState = new Map();
  const displaySurfaces = new Map();
  const gridIndicators = [];
  const spoolMeshes = new Map(Object.keys(spoolParts).map(part => [part, []]));
  const spoolMaterials = new Map();
  const spoolMarkers = Object.fromEntries(Object.entries(spoolParts).map(([part, definition]) => [
    part, gltf.scene.getObjectByName(definition.marker),
  ]));
  gltf.scene.traverse(object => {
    if (!object.isMesh) return;
    if (object.userData.projectLink === 'safespool') {
      const part = object.userData.spoolPart;
      if (spoolMeshes.has(part)) {
        spoolMeshes.get(part).push(object);
        object.userData.benchAction = { id: 'safespool', state: part };
      }
    }
    if (object.userData.name === 'Grid tie | live display') {
      object.userData.benchAction = { id: 'microgrid' };
    }
    const name = object.userData.name ?? object.name;
    const kind = [['tie', 'Grid tie | live display'], ['charge', 'Storage | BMS status LED'], ['load', 'Distribution | pillar indicator']]
      .find(([, prefix]) => name.startsWith(prefix))?.[0];
    if (kind) {
      const original = Array.isArray(object.material) ? object.material : [object.material];
      const materials = original.map(material => material.clone());
      object.material = Array.isArray(object.material) ? materials : materials[0];
      gridIndicators.push({ kind, materials });
    }
  });
  let highlightedSpoolPart = null;
  let spoolFeed = 0;
  function setSpoolPart(part) {
    if (part === highlightedSpoolPart || (part !== null && !spoolMeshes.has(part))) return false;
    for (const object of spoolMeshes.get(highlightedSpoolPart) ?? []) {
      object.material = spoolMaterials.get(object).base;
    }
    if (part !== null) {
      const accent = new THREE.Color(spoolParts[part].accent);
      for (const object of spoolMeshes.get(part)) {
        if (!spoolMaterials.has(object)) {
          const base = object.material;
          const highlighted = material => {
            const copy = material.clone();
            copy.color.lerp(accent, .34);
            copy.emissive?.copy(accent);
            copy.emissiveIntensity = .12;
            return copy;
          };
          const active = Array.isArray(base) ? base.map(highlighted) : highlighted(base);
          spoolMaterials.set(object, { base, active });
        }
        object.material = spoolMaterials.get(object).active;
      }
    }
    highlightedSpoolPart = part;
    paintDisplay('safespool', (part ?? 'payoff') + '|' + spoolFeed);
    render();
    return true;
  }
  const displaySpecs = {
    quality: { mesh: gltf.scene.getObjectByName('Display_Quality'), width: 1152 },
    can: { mesh: gltf.scene.getObjectByName('Display_CAN'), width: 1536 },
    trailhead: { mesh: gltf.scene.getObjectByName('Display_Trailhead'), width: 1152 },
    microgrid: { mesh: gltf.scene.getObjectByName('Display_Microgrid'), width: 1152 },
    safespool: { mesh: gltf.scene.getObjectByName('Display_SafeSpool'), width: 768 },
  };

  function paintDisplay(id, state) {
    const surface = displaySurfaces.get(id);
    if (!surface || displayState.get(id) === state) return false;
    const { ctx, texture } = surface;
    if (id === 'safespool') {
      const [part, percent] = state.split('|');
      drawSpoolDisplay(ctx, part, Number(percent));
    } else {
      drawInstrumentDisplay(ctx, id, state);
    }
    texture.needsUpdate = true;
    displayState.set(id, state);
    return true;
  }

  for (const [id, { mesh, width: pixels }] of Object.entries(displaySpecs)) {
    if (!mesh?.isMesh) continue;
    mesh.userData.projectLink = id;
    mesh.userData.benchAction = { id, state: id === 'safespool' ? 'jog' : undefined };
    const canvas = document.createElement('canvas');
    canvas.width = pixels;
    canvas.height = pixels * 432 / 768;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) continue;
    ctx.scale(pixels / 768, pixels / 768);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.anisotropy = anisotropy;
    mesh.material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide, toneMapped: false });
    displaySurfaces.set(id, { ctx, texture });
    paintDisplay(id, defaultInstrumentState[id] ?? 'payoff|0');
  }

  const dispatch = {
    'grid-supported': simulateMicrogrid(true),
    islanded: simulateMicrogrid(false),
  };
  function lightDispatch(state) {
    const scenario = instrumentScenario(state);
    const rows = dispatch[scenario]?.rows;
    if (!rows) return;
    const row = rows[clamp(Number(state.split('|')[1]) || 0, 0, rows.length - 1)];
    let chargeLight = 0;
    for (const { kind, materials } of gridIndicators) {
      const lit = kind === 'charge' ? chargeLight++ < Math.round(row.charge * 5) : kind === 'tie' ? row.grid > .05 : true;
      const color = !lit ? '#364c58' : kind === 'load' && row.unserved > .05 ? '#f3a94e' : '#62d8b3';
      for (const material of materials) {
        material.color?.set(color);
        material.emissive?.set(color);
        if ('emissiveIntensity' in material) material.emissiveIntensity = lit ? 1.6 : .14;
      }
    }
  }
  lightDispatch(defaultInstrumentState.microgrid);

  const setDisplay = (id, state) => {
    if (id === 'safespool') return setSpoolPart(state);
    if (id === 'utwind') {
      const updated = windBench?.set(state);
      if (updated) render();
      return updated;
    }
    if (id === 'pico' || id === 'aries') {
      const updated = benchVisuals.set(id, state);
      if (updated) render();
      return updated;
    }
    if (!defaultInstrumentState[id] || typeof state !== 'string') return false;
    const changed = paintDisplay(id, state);
    if (!changed) return false;
    if (id === 'microgrid') lightDispatch(state);
    render();
    return true;
  };
  const viewNames = Object.fromEntries(ANCHORS.map(({ id, view }) => [id, view]));
  viewNames.grid = 'Microgrid';
  viewNames.window = 'Window';
  viewNames.resume = 'Resume';
  viewNames.certificates = 'Certificates';
  const resumeFrame = gallery?.resumeFrame;
  const hasCertificates = Boolean(gallery?.frames.utek && gallery.frames.cpr);
  const isWall = name => name === 'UTEK' || name === 'Certificates';
  // Authored interior eye points keep the camera inside the gallery; Blender's
  // camera objects remain useful framing references but sit outside the room.
  // workshop.py uses Blender Z-up coordinates; glTF presents them as Three.js Y-up.
  const roomPoint = ([x, depth, height]) => new THREE.Vector3(x, height, -depth);
  const resumeCenter = resumeFrame?.getWorldPosition(new THREE.Vector3()) ?? roomPoint([-4.30, .49, 2.87]);
  const windCenter = windBench?.anchor.getWorldPosition(new THREE.Vector3()) ?? roomPoint([1.48, -1.18, 1.27]);
  const targets = {
    Hero: roomPoint([-.27, .24, 1.21]),
    Window: roomPoint([-1.62, 2.91, 2.41]),
    Resume: resumeCenter.clone().add(new THREE.Vector3(0, -.12, -.91)),
    Aries: roomPoint([-1.67, -1.65, 0.72]),
    Instrumentation: roomPoint([-0.16, 1.98, 1.11]),
    Dispatch: roomPoint([2.54, 1.48, 1.12]),
    Microgrid: roomPoint([2.54, 1.48, 1.12]),
    Converter: windCenter.clone().add(new THREE.Vector3(.38, -.13, 0)),
    Quality: roomPoint([3.93, -.09, 1.27]),
    CAN: roomPoint([-2.39, 1.20, 1.33]),
    SafeSpool: roomPoint([-3.61, -.34, 1.16]),
    UTEK: roomPoint([4.43, .99, 2.23]),
    Trailhead: roomPoint([3.53, -1.74, 1.25]),
  };
  for (const [id, name] of [['Aries','aries'], ['Instrumentation','pico'], ['Dispatch','microgrid'], ['Quality','quality'], ['CAN','can'], ['SafeSpool','safespool'], ['UTEK','utek'], ['Trailhead','trailhead']]) {
    const object = targetObjects.get(name);
    if (object && !['CAN', 'Instrumentation', 'Quality', 'UTEK'].includes(id)) targets[id].copy(object.getWorldPosition(new THREE.Vector3()));
  }
  targets.Aries.y = .72;
  const routeSpecs = {
    Hero: { eye: [1.42, -5.71, 2.12], fov: 42 },
    Window: { eye: [-1.47, -.43, 2.07], fov: 36 },
    Resume: { eye: [-2.35, -.95, 2.56], fov: 40 },
    Aries: { eye: [-.73, -2.93, 1.29], fov: 35 },
    Instrumentation: { eye: [-0.68, -.16, 2.04], fov: 41.5 },
    Dispatch: { eye: [2.42, -0.55, 1.62], fov: 45 },
    Microgrid: { eye: [2.42, -0.55, 1.62], fov: 45 },
    Converter: { eye: [1.82, -3.26, 1.68], fov: 36 },
    Quality: { eye: [2.62, -1.16, 1.67], fov: 41 },
    CAN: { eye: [-2.14, -.26, 1.51], fov: 32 },
    SafeSpool: { eye: [-2.65, -1.55, 1.68], fov: 40 },
    Trailhead: { eye: [3.33, -3.22, 1.74], fov: 48 },
  };
  const makePose = (name, eye = routeSpecs[name].eye, fov = routeSpecs[name].fov, aimAt = targets[name]) => {
    const position = roomPoint(eye);
    const aim = aimAt.clone();
    const helper = new THREE.PerspectiveCamera();
    helper.position.copy(position);
    helper.lookAt(aim);
    return { position, aim, quaternion: helper.quaternion.clone(), fov };
  };
  const authoredViews = Object.fromEntries(Object.keys(routeSpecs).map(name => [name, makePose(name)]));
  // The staging model carries authored photographic and exhibit approaches.
  // Adopt those transforms so its WebGL opening matches the model stills.
  const poseFromCamera = name => {
    const source = importedCameras.get(name);
    if (!source) return null;
    const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(source.quaternion).normalize();
    const aim = source.position.clone().addScaledVector(direction, source.position.distanceTo(targets[name]));
    return { position: source.position.clone(), aim, quaternion: source.quaternion.clone(), fov: source.fov };
  };
  for (const name of ['SafeSpool', 'Trailhead']) {
    const authored = poseFromCamera(name);
    if (authored) authoredViews[name] = authored;
  }
  const narrow = { get matches() {
    return portrait === undefined
      ? matchMedia('(max-width: 620px) and (orientation: portrait)').matches
      : Boolean(portrait);
  } };
  const narrowViews = {
    Hero: makePose('Hero', [-.44, -5.53, 1.96], 55, roomPoint([-1.18, .30, 1.00])),
    Window: makePose('Window', [-1.48, -.43, 2.12], 38, roomPoint([-1.5, 2.92, 2.36])),
    Resume: makePose('Resume', [-2.26, -1.05, 2.48], 54, resumeCenter.clone().add(new THREE.Vector3(0, -.69, 0))),
    Aries: makePose('Aries', routeSpecs.Aries.eye, 46, roomPoint([-1.67, -1.65, .71])),
    Instrumentation: makePose('Instrumentation', [-.33, .13, 2.04], 44,
      roomPoint([-.52, 1.97, 1.13])),
    Dispatch: makePose('Dispatch', routeSpecs.Dispatch.eye, routeSpecs.Dispatch.fov,
      targets.Dispatch.clone().add(new THREE.Vector3(0, -.55, 0))),
    // Frame the readout and the adjacent status LEDs together on phones.
    Microgrid: makePose('Microgrid', [2.04, -.13, 1.52], 49, roomPoint([1.86, 1.12, 1.16])),
    Converter: makePose('Converter', [1.59, -3.38, 1.68], 54,
      windCenter.clone().add(new THREE.Vector3(0, -.14, 0))),
    Quality: makePose('Quality', [2.75, -1.18, 1.57], 44, roomPoint([3.74, .12, 1.3])),
    CAN: makePose('CAN', [-2.49, .37, 1.46], 35,
      roomPoint([-2.60, 1.23, 1.34])),
    SafeSpool: makePose('SafeSpool', [-2.81, -1.58, 1.76], 48,
      targets.SafeSpool.clone().add(new THREE.Vector3(0, .015, 0))),
    Trailhead: makePose('Trailhead', [3.57, -2.77, 1.50], 46, roomPoint([3.72, -1.45, 1.25])),
  };
  const viewPose = name => {
    if (!isWall(name)) return (narrow.matches && narrowViews[name]) || authoredViews[name] || authoredViews.Hero;
    const { y, z, span } = certificateLayout(width, height,
      name === 'UTEK' && matchMedia('(min-width: 901px)').matches);
    const distance = 2.05;
    const fov = THREE.MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)));
    return makePose(name, [4.41 - distance, -z, y], fov, roomPoint([4.41, -z, y]));
  };
  const aspectFov = (pose, aspect, view) => {
    if (isWall(view)) return pose;
    if (narrow.matches && view === 'Window') {
      // Keep the tower and constellation on opposite sides of the centre post.
      return Math.max(pose, THREE.MathUtils.radToDeg(2 * Math.atan(.218 / aspect)));
    }
    if (narrow.matches && ['Hero', 'Aries', 'Resume', 'Quality', 'Converter', 'Microgrid', 'Trailhead'].includes(view)) return pose;
    const reference = 16 / 9;
    if (aspect >= reference) return pose;
    const radians = THREE.MathUtils.degToRad(pose) / 2;
    const expanded = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(radians) * reference / aspect));
    return clamp(expanded, pose, 78);
  };
  const applyPose = (pose) => {
    camera.position.copy(pose.position);
    camera.quaternion.copy(pose.quaternion);
    camera.fov = pose.fov;
    currentAim.copy(pose.aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  };

  let currentView = 'Hero';
  let motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let animationFrame = 0;
  let resizeObserver;
  let tween = null;
  let panYaw = 0;
  let panPitch = 0;
  let disposed = false;
  let width = 1;
  let height = 1;
  let pixelRatio = 0;
  const currentAim = authoredViews.Hero.aim.clone();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const worldPoint = new THREE.Vector3();

  const projectPoint = object => {
    if (!object) return { x: .5, y: .5, visible: false };
    const p = object.getWorldPosition(worldPoint).project(camera);
    return {
      x: clamp((p.x + 1) * .5, 0, 1),
      y: clamp((1 - p.y) * .5, 0, 1),
      visible: p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= 1.12 && Math.abs(p.y) <= 1.12,
    };
  };

  const projectPositions = () => {
    const out = Object.fromEntries(ANCHORS.map(({ id }) => [id, projectPoint(targetObjects.get(id))]));
    const spool = currentView === 'SafeSpool'
      ? Object.fromEntries(Object.entries(spoolMarkers).map(([part, marker]) => [part, projectPoint(marker)]))
      : undefined;
    const pico = currentView === 'Instrumentation'
      ? Object.fromEntries(Object.entries(benchVisuals.anchors).map(([mode, part]) => [mode, projectPoint(part)]))
      : undefined;
    const skyline = currentView === 'Window' ? outdoors?.project(camera, width, height) : undefined;
    const certificates = {};
    if (hasCertificates) {
      // Keep the project marker above the frame so the photograph itself is clickable.
      if (currentView === 'Hero') {
        let top = -Infinity;
        for (const frame of Object.values(gallery.frames)) {
          for (const x of [-.519, .519]) {
            const p = frame.localToWorld(worldPoint.set(x, .434, .022)).project(camera);
            if (p.z >= -1 && p.z <= 1) top = Math.max(top, p.y);
          }
        }
        if (Number.isFinite(top)) out.utek = { ...projectPoint(gallery.frames.utek), y: (1 - top) / 2 };
      }
      if (isWall(currentView)) {
        for (const [id, anchor] of Object.entries(gallery.anchors)) certificates[id] = projectPoint(anchor);
      }
    }
    onPositions(out, { yaw: panYaw, spool, pico, certificates, resume: projectPoint(resumeFrame), skyline });
  };

  let onCourt = false;
  // Only a slow device loses resolution, and only while something moves.
  let settled = true;
  let motionScale = 1;
  let settleTimer = 0;
  let lastFrame = 0;
  let slowFrames = 0;
  function moving(now = performance.now()) {
    const gap = now - lastFrame;
    lastFrame = now;
    if (gap > 4 && gap < 250) slowFrames = gap > 27 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 5 && motionScale > .5) {
      motionScale = Math.max(.5, motionScale - .2);
      slowFrames = 0;
    }
    if (motionScale < 1 && settled) { settled = false; resize(); }
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resize();
    }, 160);
  }
  const render = () => {
    if (disposed || onCourt) return;
    renderer.render(scene, camera);
    highlight.draw();
    projectPositions();
  };
  // Three soft spots pick out the benches that match a visitor's interests.
  // They stay out of the shader until someone chooses an interest.
  const taskSpots = [4.2, 2.7, 2.7].map((strength, i) => {
    const light = new THREE.SpotLight(i === 0 ? 0xffdfac : 0xffe9cf, 0, 2.1, .50, .82, 2);
    light.visible = false;
    scene.add(light, light.target);
    return {light, strength};
  });
  let recommendation = 0;
  async function recommend(ids) {
    const turn = ++recommendation;
    const points = taskSpots.map((_, i) => targets[viewNames[ids[i]]]);
    const lit = points.some(Boolean);
    taskSpots.forEach(({light, strength}, i) => {
      light.intensity = points[i] ? strength : 0;
      if (!points[i]) return;
      light.target.position.copy(points[i]);
      light.position.copy(points[i]).add(new THREE.Vector3(-.19, 1.06, .46));
    });
    if (lit !== taskSpots[0].light.visible) {
      for (const {light} of taskSpots) light.visible = lit;
      await renderer.compileAsync(scene, camera).catch(() => {});
      if (disposed || turn !== recommendation) return;
    }
    render();
  }
  // Writes an employer's name on the blackboard, or wipes it when the visitor changes interests.
  async function greet(name) {
    if (name === greeted) return;
    greeted = name;
    chalk?.dispose();
    chalk = null;
    const written = name && await createChalk({THREE, scene, name, anisotropy});
    if (disposed || name !== greeted) return written?.dispose();
    chalk = written || null;
    chalk?.light(lightmaps.mode === 'night');
    render();
  }
  const benchVisuals = createBenchVisuals({ THREE, model: gltf.scene, render, canAnimate: () => motion });
  benchVisuals.set('pico', 'pico:charge'); // The oscilloscope is on before anyone opens its bench.
  const spoolMotion = createSpoolMotion({
    THREE, model: gltf.scene, render, canAnimate: () => motion,
    onProgress(progress) {
      spoolFeed = Math.round(progress * 100);
      paintDisplay('safespool', (highlightedSpoolPart ?? 'payoff') + '|' + spoolFeed);
      onSpoolProgress(spoolFeed);
    },
  });

  const highlight = createHighlight(THREE, renderer, scene, camera, gltf.scene);
  let portraitLayout = narrow.matches;
  const resize = () => {
    if (disposed || onCourt) return;
    const nextWidth = Math.max(1, mount.clientWidth);
    const nextHeight = Math.max(1, mount.clientHeight);
    const pixelLimit = Math.sqrt(PIXEL_BUDGET / (nextWidth * nextHeight));
    const desiredRatio = Math.max(window.devicePixelRatio || 1, nextWidth < 620 ? 1.75 : 1.5);
    const nextRatio = capture ? 1.5 : Math.min(2, desiredRatio, pixelLimit) * (settled ? 1 : motionScale);
    if (nextWidth === width && nextHeight === height && nextRatio === pixelRatio) return;
    width = nextWidth;
    height = nextHeight;
    if (nextRatio !== pixelRatio) {
      pixelRatio = nextRatio;
      renderer.setPixelRatio(pixelRatio);
    }
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    gallery?.arrange(certificateLayout(width, height));
    const pose = viewPose(currentView);
    const fov = aspectFov(pose.fov, camera.aspect, currentView);
    if (portraitLayout !== narrow.matches || isWall(currentView)) {
      portraitLayout = narrow.matches;
      cancelTween();
      panYaw = panPitch = 0;
      applyPose({ ...pose, fov });
    } else if (tween) tween.finalPose.fov = fov;
    else camera.fov = fov;
    camera.updateProjectionMatrix();
    render();
  };

  const stopAnimation = () => {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  };

  const cancelTween = () => {
    if (!tween) return;
    stopAnimation();
    const old = tween;
    tween = null;
    old.resolve?.(false);
  };

  const moveCamera = (destination, room = false) => new Promise(resolve => {
    const start = {
      position: camera.position.clone(),
      quaternion: camera.quaternion.clone(),
      aim: currentAim.clone(),
      fov: camera.fov,
    };
    const travel = planCameraTravel(start, destination, { room });
    const active = { startedAt: performance.now(), resolve, finalPose: destination };
    tween = active;
    const step = now => {
      animationFrame = 0;
      if (disposed || tween !== active) return;
      const progress = clamp((now - active.startedAt) / travel.duration, 0, 1);
      moving(now);
      travel.apply(camera, currentAim, progress);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      render();
      if (progress < 1) animationFrame = requestAnimationFrame(step);
      else {
        tween = null;
        resolve(true);
      }
    };
    animationFrame = requestAnimationFrame(step);
  });

  const setView = (name) => {
    if (disposed) return Promise.resolve(false);
    clearHover();
    const pose = viewPose(name);
    cancelTween();
    if (name !== currentView) {
      benchVisuals.leave();
      if (currentView === 'SafeSpool') spoolMotion.leave();
    }
    currentView = name;
    camera.zoom = 1;
    panYaw = panPitch = 0;
    const destination = { ...pose, fov: aspectFov(pose.fov, width / height, name) };
    const alreadyThere = camera.position.distanceTo(destination.position) < .015 &&
      camera.quaternion.angleTo(destination.quaternion) < .008 &&
      Math.abs(camera.fov - destination.fov) < .1;
    if (!motion || alreadyThere) {
      applyPose(destination);
      render();
      return Promise.resolve(true);
    }
    return moveCamera(destination, true);
  };

  applyPose(viewPose('Hero'));
  scene.add(camera);
  renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());

  function pick(event) {
    if (currentView === 'Window') return {};
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(gltf.scene, true).find(h => h.object.isMesh && h.object.visible);
    const {workshopAction, benchAction, projectLink} = hit?.object.userData || {};
    if (workshopAction) return {id:workshopAction};
    if (benchAction && currentView === viewNames[benchAction.id]) return {id:benchAction.id, action:benchAction};
    let nearest = projectLink || benchAction?.id;
    if (!nearest && hit) {
      let best = Infinity;
      for (const [id, object] of targetObjects) {
        object.getWorldPosition(worldPoint);
        const distance = worldPoint.distanceTo(hit.point);
        if (distance < best) { best = distance; nearest = id; }
      }
      if (best > 0.78) nearest = null;
    } else if (!hit) {
      let best = 44;
      for (const [id, object] of targetObjects) {
        object.getWorldPosition(worldPoint);
        const p = worldPoint.project(camera);
        const px = (p.x + 1) * .5 * rect.width;
        const py = (1 - p.y) * .5 * rect.height;
        const d = Math.hypot(px - (event.clientX - rect.left), py - (event.clientY - rect.top));
        if (d < best) { best = d; nearest = id; }
      }
    }
    return {id: nearest === 'grid' ? 'microgrid' : nearest};
  }

  let hoverFrame = 0;
  let latest;
  function clearHover() {
    cancelAnimationFrame(hoverFrame);
    hoverFrame = 0;
    onHover();
    renderer.domElement.style.cursor = '';
    if (highlight.set(null)) render();
  }
  function preview() {
    hoverFrame = 0;
    if (disposed || down || tween) return;
    let {id} = pick(latest);
    if (currentView !== 'Hero' && !id?.startsWith('certificate-')) id = undefined;
    renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    if (highlight.set(id)) render();
    onHover(id, latest.clientX, latest.clientY);
  }
  let down = null;
  const onPointerDown = (event) => {
    if (onCourt) return;
    clearHover();
    down = { x: event.clientX, y: event.clientY, moved: false };
    renderer.domElement.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event) => {
    if (!down) {
      if (event.pointerType !== 'touch' && (currentView === 'Hero' || isWall(currentView))) {
        latest = event;
        if (!hoverFrame) hoverFrame = requestAnimationFrame(preview);
      }
      return;
    }
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    if (!down.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    down.moved = true;
    panBy(dx, dy);
    down.x = event.clientX;
    down.y = event.clientY;
  };
  const onPointerUp = (event) => {
    if (!down) return;
    if (!down.moved && event.type === 'pointerup') {
      const {id, action} = pick(event);
      if (id === 'light') onLightPick();
      else if (id === 'resume') onResumePick();
      else if (id?.startsWith('certificate-')) onCertificatePick(id.slice('certificate-'.length));
      else if (action) onBenchControl(action.id, action.state);
      else if (id) onPick(id);
    }
    down = null;
  };
  renderer.domElement.addEventListener('pointerleave', clearHover);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerUp);

  resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(mount);
  resize();

  const focus = (id) => {
    const name = viewNames[String(id).toLowerCase()] || String(id);
    return setView(name);
  };
  const reset = () => setView('Hero');
  const look = (direction) => {
    const sign = direction === 'left' ? -1 : direction === 'right' ? 1 : Number(direction);
    if (sign !== -1 && sign !== 1) return;
    panYaw = clamp(panYaw - sign * 0.16, -0.72, 0.72);
    const pose = panPose();
    cancelTween();
    if (!motion) { applyPose(pose); render(); return Promise.resolve(true); }
    return moveCamera(pose);
  };
  function panPose() {
    const base = viewPose(currentView);
    const direction = base.aim.clone().sub(base.position).normalize();
    direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), panYaw);
    const right = direction.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
    direction.applyAxisAngle(right, panPitch).normalize();
    const helper = new THREE.PerspectiveCamera();
    // Circle the selected object so it stays in frame. The room itself pans in place.
    if (currentView !== 'Hero' && currentView !== 'Window' && currentView !== 'Resume') {
      const offset = base.position.clone().sub(base.aim);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), clamp(panYaw, -.48, .48));
      offset.applyAxisAngle(right, clamp(panPitch, -.16, .24));
      helper.position.copy(base.aim).add(offset);
      helper.lookAt(base.aim);
      return { position: helper.position, aim: base.aim.clone(), quaternion: helper.quaternion, fov: camera.fov };
    }
    helper.position.copy(camera.position);
    helper.lookAt(camera.position.clone().add(direction));
    const aim = camera.position.clone().addScaledVector(direction, currentAim.distanceTo(camera.position));
    return { position: camera.position.clone(), aim, quaternion: helper.quaternion.clone(), fov: camera.fov };
  }
  function panBy(dx, dy) {
    if (disposed) return;
    moving();
    cancelTween();
    panYaw = clamp(panYaw - dx * 0.0022, -0.72, 0.72);
    panPitch = clamp(panPitch - dy * 0.0018, -0.24, 0.24);
    applyPose(panPose());
    render();
  }
  function zoom(delta) {
    if (disposed || tween) return camera.zoom;
    camera.zoom = clamp(camera.zoom * Math.pow(1.25, delta), 1, 2.45);
    camera.updateProjectionMatrix();
    render();
    return camera.zoom;
  }
  const setMotion = (enabled) => {
    motion = Boolean(enabled);
    if (!motion && tween) {
      const active = tween;
      stopAnimation();
      tween = null;
      const target = active.finalPose;
      applyPose(target);
      render();
      active.resolve?.(true);
    }
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelTween();
    resizeObserver?.disconnect();
    cancelAnimationFrame(hoverFrame);
    clearTimeout(settleTimer);
    highlight.dispose();
    renderer.domElement.removeEventListener('pointerleave', clearHover);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointermove', onPointerMove);
    renderer.domElement.removeEventListener('pointerup', onPointerUp);
    renderer.domElement.removeEventListener('pointercancel', onPointerUp);
    benchVisuals.dispose();
    spoolMotion.dispose();
    outdoors?.dispose();
    for (const [object, { base, active }] of spoolMaterials) {
      object.material = base;
      for (const material of Array.isArray(active) ? active : [active]) material.dispose();
    }
    scene.traverse((object) => {
      object.geometry?.dispose();
      if (object.material) {
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          material.map?.dispose();
          material.dispose();
        }
      }
    });
    reflections.dispose();
    lightmaps.dispose();
    studioLight.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };

  // The replay uses the existing GPU context and a copy of the same robot.
  // Keep the workshop camera and its original canvas size intact on return.
  function openCourt(host) {
    if (onCourt || disposed || !benchVisuals.aries) return null;
    benchVisuals.leave();
    const court = createCourt(renderer, benchVisuals.aries, studioLight.texture);
    const canvas = renderer.domElement;
    const description = canvas.getAttribute('aria-label');
    onCourt = true;
    down = null;
    host.append(canvas);
    canvas.setAttribute('aria-label', 'Aries collects a purple ball and scores in a practice basket.');
    let w, h;
    return {
      draw(state) {
        if (w !== host.clientWidth || h !== host.clientHeight) {
          w = Math.max(1, host.clientWidth);
          h = Math.max(1, host.clientHeight);
          renderer.setPixelRatio(Math.min(2, Math.sqrt(COURT_PIXEL_BUDGET / (w * h))));
          renderer.setSize(w, h, false);
        }
        court.draw(state, w/h);
      },
      dispose() {
        court.dispose();
        onCourt = false;
        if (disposed) return;
        canvas.setAttribute('aria-label', description);
        mount.append(canvas);
        width = height = pixelRatio = 0;
        resize();
      },
    };
  }

  await setNight(night);

  const renderStill = () => new Promise((resolve, reject) => {
    if (disposed) { reject(new Error('The showroom has been disposed.')); return; }
    renderer.render(scene, camera);
    highlight.draw();
    projectPositions();
    renderer.domElement.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error('The browser could not encode the showroom still.'));
    }, 'image/webp', 0.94);
  });

  return {
    focus, reset, look, panBy, zoom, recommend, greet, setNight, setMotion, setDisplay, renderStill, openCourt, dispose,
    hasCertificates,
    hasWindBench: Boolean(windBench),
    jogSpool: spoolMotion.jog,
    scrubSpool: spoolMotion.scrub,
  };
}
