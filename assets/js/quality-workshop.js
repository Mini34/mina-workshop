import { bindPhotoGallery, photoDialog } from './photo-viewer.js';
import { mountWelcome } from './visitor.js';
import { getVisit, tourOrder } from './visitor-profiles.js';
import { greeting, showGreeting } from './employer-visit.js';
import { workshopLighting, lightingKey } from './workshop-lighting.js';
import { mountSkyline, eveningInterval } from './skyline.js';
import { showPractice } from './aries-replay.js';
import { positions, spoolPositions } from './quality-marker-positions.js';
import { projects as existingProjects } from './studio-projects.js';
import { initialSpoolPart, spoolParts, spoolStill } from './studio-safespool.js';
import { mountBenchControls } from './quality-bench-controls.js';
import { instrumentScenario, mountInstrumentControls } from './quality-instrument-controls.js';
import { mountWindControls } from './quality-ut-wind-controls.js';

const projects = {
  ...existingProjects,
  pico: {
    ...existingProjects.pico,
    href: 'pico.html', evidence: 'See the prototype and test results',
    description: 'I built this Pico 2 W bench tool to capture RC transients and check calibrated DC signals.',
    image: 'assets/img/quality-pico-prototype-photo.webp',
    alt: 'Annotated photograph of the Pico 2 W prototype with its breadboard, INA219, OLED, capacitor, manual switch, and load resistor',
    figureLabel: 'Compare with the prototype photo',
    figureCaption: 'The photograph shows the built prototype. The trace on the reconstructed OLED is illustrative.',
  },
  utek: {
    ...existingProjects.utek,
    description: 'Our team compared electricity supply and backup for a hypothetical 100 MW data centre in Sault Ste. Marie.',
  },
  quality: {
    ...existingProjects.quality,
    description: 'I built this lab to measure RMS voltage and frequency and distinguish sags from swells.',
  },
  utwind: {
    title: 'UT Wind Converter Lab', label: 'UT Wind', category: 'Power & systems',
    discipline: 'Power Systems · Converter Subteam',
    description: 'I investigated how our four-switch buck–boost converter limits inrush and connects its load during startup.',
    evidence: 'Read my converter subteam work', href: 'ut-wind.html',
  },
};

const stage = document.querySelector('.stage');
const frame = document.querySelector('.room');
const fallbackFrame = frame.closest('picture');
const exhibit = document.querySelector('.exhibit');
const exhibitContent = document.querySelector('.exhibit-content');
const exhibitLink = document.querySelector('#exhibit-link');
const closeup = document.querySelector('.closeup');
const viewport = document.querySelector('#viewport');
const markers = document.querySelector('.markers');
const resumeFrameAction = document.querySelector('#resume-frame-action');
const resumeDialog = document.querySelector('#resume-dialog');
const certificateView = document.querySelector('#certificate-view');
const certificateFrames = document.querySelector('#certificate-frames');
const viewUtek = document.querySelector('#view-utek');
const frameButtons = [...certificateFrames.querySelectorAll('button[data-certificate]')];
const certificateImages = Object.fromEntries(frameButtons.map(button =>
  [button.dataset.certificate, button.querySelector('img')]));
const inspectCertificate = bindPhotoGallery(certificateFrames);
function openCertificate(id, trigger) {
  const i = frameButtons.findIndex(button => button.dataset.certificate === id);
  if (i < 0 || photoDialog.open) return;
  hidePreview();
  const label = frameButtons[i];
  inspectCertificate(i, trigger ?? (label.getClientRects().length ? label : certificateView));
}
viewUtek.addEventListener('click', () => openCertificate('utek', viewUtek));
certificateView.addEventListener('click', () => {
  if (stage.dataset.view === 'certificates') navigate(undefined, { restore: true });
  else navigate(undefined, { view: 'certificates', opener: certificateView });
});
const index = document.querySelector('.studio-index');
const indexPanel = document.querySelector('.studio-index-panel');
const tour = document.querySelector('.tour');
const tourStart = document.querySelector('#tour-start');
const tourPosition = document.querySelector('#tour-position');
const stops = ['aries', 'safespool', 'can', 'pico', 'utwind', 'microgrid', 'quality', 'trailhead', 'utek'];
let interest = getVisit().profile;
let route = tourOrder(stops, interest);
let greeted;
if (interest?.employer) document.querySelector('.workshop-loading').lastChild.nodeValue = greeting('').hello + ' Loading my 3D workshop…';
const demo = document.querySelector('#exhibit-demo');
const figure = document.querySelector('.exhibit-figure');
const figureSummary = figure.querySelector('summary');
const figureImage = figure.querySelector('img');
const figureCaption = figure.querySelector('figcaption');
const spoolInspector = document.querySelector('#spool-inspector');
const spoolDescription = document.querySelector('#spool-description');
const spoolMarker = document.querySelector('#spool-marker');
const spoolFeedControls = document.querySelector('#spool-feed-controls');
const spoolFeed = document.querySelector('#spool-feed');
const spoolFeedValue = document.querySelector('#spool-feed-value');
const spoolJog = document.querySelector('#spool-jog');
const spoolButtons = new Map([...spoolInspector.querySelectorAll('[data-spool-part]')]
  .map(button => [button.dataset.spoolPart, button]));
const picoActions = document.querySelector('#pico-actions');
const picoButtons = [...picoActions.querySelectorAll('[data-pico-mode]')];
const scopeActions = document.querySelector('#scope-actions');
const scopeButtons = [...scopeActions.querySelectorAll('[data-scope-action]')];
const windActions = document.querySelector('#wind-actions');
const windActionButtons = [...windActions.querySelectorAll('[data-wind-action]')];
const markerButtons = new Map();
const indexButtons = new Map();
const demoProjects = new Set(['aries', 'pico', 'microgrid', 'quality', 'can', 'utek', 'trailhead', 'utwind']);
const openingProjects = ['aries', 'safespool', 'pico', 'utwind', 'microgrid', 'can', 'quality', 'trailhead', 'utek'];
const leftProjects = ['safespool', 'aries', 'can', 'pico'];
const rightProjects = ['utwind', 'quality', 'trailhead', 'utek', 'microgrid', 'pico'];

function projectButton(id, asMarker) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.exhibit = id;
  button.setAttribute('aria-pressed', 'false');
  button.textContent = projects[id].label;
  if (asMarker) {
    button.className = 'marker';
    const dot = document.createElement('span');
    dot.textContent = '+';
    dot.setAttribute('aria-hidden', 'true');
    button.prepend(dot);
    markers.append(button);
  }
  return button;
}

const workAreas = new Map();
for (const [id, project] of Object.entries(projects)) {
  if (!workAreas.has(project.category)) workAreas.set(project.category, []);
  workAreas.get(project.category).push(id);
  markerButtons.set(id, projectButton(id, true));
}

for (const [area, ids] of workAreas) {
  const choices = document.createElement('div');
  choices.className = 'studio-index-group';
  const caption = document.createElement('h2');
  caption.textContent = area;
  choices.append(caption);

  for (const id of ids) {
    const choice = projectButton(id, false);
    indexButtons.set(id, choice);
    choices.append(choice);
  }
  indexPanel.append(choices);
}
const exhibitButtons = [...markerButtons.values(), ...indexButtons.values()];
const explore = document.querySelector('#explore');
const windowButton = document.querySelector('#window-view');
const benchButton = document.querySelector('#bench-view');
const reset = document.querySelector('#reset');
const rotationButtons = [document.querySelector('#look-left'), document.querySelector('#look-right')];
const status = document.querySelector('#status');
const stageInstruction = document.querySelector('#stage-instruction');
const noMotion = matchMedia('(prefers-reduced-motion: reduce)');
let still = noMotion.matches || document.documentElement.classList.contains('motion-off');
document.addEventListener('studio-motion', event => {
  still = !event.detail;
  scene?.setMotion(!still);
  skyline.setMotion(!still);
});
const night = document.querySelector('#night');
const labels = document.querySelector('#labels');
const zoomIn = document.querySelector('#in');
const zoomOut = document.querySelector('#out');
const lighting = workshopLighting();
night.addEventListener('click', () => {
  lighting.select(night.getAttribute('aria-pressed') !== 'true');
  skyline.refresh();
});
labels.addEventListener('click', () => {
  labels.setAttribute('aria-pressed', String(!stage.classList.toggle('clean')));
});
function displayZoom(value = 1) {
  zoomOut.disabled = value <= 1;
  zoomIn.disabled = value >= 2.45;
}
for (const [button, delta] of [[zoomIn,1], [zoomOut,-1]]) {
  button.addEventListener('click', () => displayZoom(scene.zoom(delta)));
}

const portrait = matchMedia('(max-width: 620px) and (orientation: portrait)');
const imageCache = new Map();
let selected;
let scene;
const skyline = mountSkyline(document.querySelector('.skyline'), {
  getLighting: lighting.current,
  shade(darkness, outage = 0, drill = false) {
    const dark = darkness >= .5;
    stage.dataset.lighting = dark ? 'night' : 'day';
    night.setAttribute('aria-pressed', String(dark));
    night.disabled = drill;
    scene?.setNight(dark, darkness, outage);
  },
  async openBench(id) {
    if (!await navigate(id, { opener: windowButton, keyboard: true })) return;
    if (id === 'utwind') {
      windControls.activate('case:high');
      windControls.activate('signal:voltage');
      windControls.activate('step:load');
      return;
    }
    demo.querySelector('[data-instrument-action="grid-supported"]').click();
    const range = demo.querySelector('input[type=range]');
    range.value = String(eveningInterval);
    range.dispatchEvent(new Event('input'));
  },
});
skyline.setMotion(!still);
function refreshLighting() {
  lighting.sync();
  skyline.refresh();
}
refreshLighting();
window.addEventListener('storage', event => {
  if (event.key === lightingKey || event.key === null) refreshLighting();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshLighting();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshLighting();
});
setInterval(() => {
  if (!document.hidden) skyline.refresh();
}, 60000);

let sceneLoading;
let livePositions = {};
let liveResumePosition;
let liveCertificates = {};
function displayFrames() {
  const wall = stage.dataset.view === 'certificates' || stage.dataset.view === 'utek';
  const waiting = stage.hasAttribute('data-loading') && !stage.hasAttribute('data-live');
  certificateFrames.hidden = !wall || (!waiting && stage.hasAttribute('data-moving'));
  if (certificateFrames.hidden) return;
  const physical = Boolean(scene?.hasCertificates && stage.hasAttribute('data-live'));
  certificateFrames.toggleAttribute('data-physical', physical);
  for (const button of frameButtons) {
    const point = liveCertificates[button.dataset.certificate];
    button.hidden = physical && (!point?.visible || point.y * stage.clientHeight + 44 > stage.clientHeight);
    if (physical && !button.hidden) {
      button.style.setProperty('--frame-x', point.x * 100 + '%');
      button.style.setProperty('--frame-y', point.y * 100 + '%');
    }
  }
}
let resumeOpening = false;
let liveSpoolPositions = {};
let livePicoPositions = {};
let yaw = 0;
let demoState;
let windControls;
let canReplay = 'baseline';
let sceneUnavailable = false;
let returnFocus;
let navigation = 0;
let openingPan;
let spoolPart = initialSpoolPart;

function placeMarkers(points, order) {
  const overview = order === openingProjects;
  if (interest) order = tourOrder(order, interest);
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const placed = resumeFrameAction.hidden ? [] : [{
    x: resumeFrameAction.offsetLeft, y: resumeFrameAction.getBoundingClientRect().top - stage.getBoundingClientRect().top,
    width: resumeFrameAction.offsetWidth, height: resumeFrameAction.offsetHeight,
  }];
  const small = portrait.matches;
  const limit = placed.length + (overview ? (small ? 4 : 9) : (small ? 3 : 6));
  for (const [id, button] of markerButtons) {
    button.hidden = !order.includes(id) || !points[id]?.visible;
  }
  for (const id of order) {
    const button = markerButtons.get(id);
    if (!button || button.hidden) continue;
    if (placed.length === limit || points[id].x < .025 || points[id].x > .975) {
      button.hidden = true;
      continue;
    }
    const p = points[id];
    const size = { width: button.offsetWidth, height: button.offsetHeight };
    const offsetX = id === 'aries' && !small ? -size.width - 67 : -14;
    const offsetY = id === 'aries' ? (small ? 65 : 40) : -31;
    const x = Math.max(7, Math.min(width - size.width - 7, p.x * width + offsetX));
    const desiredY = p.y * height + offsetY - (size.height / 2);
    const y = [0, 44, -44, 88, -88].map(offset =>
      Math.max(7, Math.min(height - size.height - 7, desiredY + offset)),
    ).find(top => !placed.some(other =>
      x < other.x + other.width + 6 && x + size.width + 6 > other.x &&
      top < other.y + other.height + 6 && top + size.height + 6 > other.y,
    ));
    if (y === undefined) {
      button.hidden = true;
      continue;
    }
    button.style.setProperty('--x', x + 'px');
    button.style.setProperty('--y', y + 'px');
    placed.push({ x, y, ...size });
  }
}

function positionStill() {
  if (fallbackFrame.hidden || scene || !frame.naturalWidth || !frame.naturalHeight || selected) return;
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const scale = Math.max(w / frame.naturalWidth, h / frame.naturalHeight);
  const sw = frame.naturalWidth * scale;
  const sh = frame.naturalHeight * scale;
  const current = positions[portrait.matches ? 'Vertical' : 'Hero'];
  const points = Object.fromEntries(Object.entries(current).map(([id, [x, y]]) => {
    const px = x * sw + (w - sw) / 2;
    const py = y * sh + (h - sh) / 2;
    return [id, { x: px / w, y: py / h, visible: px >= -8 && px <= w + 8 && py >= 0 && py < h }];
  }));
  placeMarkers(points, openingProjects);
}

function positionLiveMarkers() {
  const order = yaw > .13 ? leftProjects : yaw < -.13 ? rightProjects : openingProjects;
  placeMarkers(livePositions, order);
}

function positionPicoControls() {
  picoActions.hidden = selected !== 'pico' || exhibit.hidden ||
    !stage.hasAttribute('data-live') || stage.hasAttribute('data-moving');
  if (picoActions.hidden) return;
  const stageRect = stage.getBoundingClientRect();
  const cardRect = exhibit.getBoundingClientRect();
  const maxX = cardRect.top < stageRect.bottom && cardRect.left > stageRect.left
    ? cardRect.left - stageRect.left - 9 : stage.clientWidth - 9;
  const placed = [];
  for (const button of picoButtons) {
    const point = livePicoPositions[button.dataset.picoMode];
    button.hidden = !point?.visible;
    if (button.hidden) continue;
    const width = button.offsetWidth;
    const height = button.offsetHeight;
    const x = Math.max(9, Math.min(maxX - width, point.x * stage.clientWidth - width / 2));
    const y = [-height - 12, 18, -height - 55, 62]
      .map(offset => Math.max(9, Math.min(stage.clientHeight - height - 9, point.y * stage.clientHeight + offset)))
      .find(top => !placed.some(other => x < other.x + other.width + 6 && x + width + 6 > other.x &&
        top < other.y + other.height + 6 && top + height + 6 > other.y));
    button.hidden = y === undefined;
    if (button.hidden) continue;
    button.style.setProperty('--control-x', x + 'px');
    button.style.setProperty('--control-y', y + 'px');
    placed.push({ x, y, width, height });
  }
}

function selectBenchControl(id, state) {
  if (selected !== id || exhibit.hidden) return;
  if (id === 'utwind') {
    windControls?.activate(state);
    return;
  }
  if (id === 'safespool') {
    if (state === 'jog') scene?.jogSpool();
    else spoolButtons.get(state)?.click();
    return;
  }
  const buttons = [...demo.querySelectorAll('.demo-options button')];
  if (!buttons.length) return;
  const active = buttons.findIndex(button => button.getAttribute('aria-pressed') === 'true');
  const button = state ? buttons.find(item => item.dataset.benchState === state) :
    buttons[(active + 1) % buttons.length];
  button?.click();
}

function positionResumeFrame() {
  const point = liveResumePosition;
  resumeFrameAction.hidden = !stage.hasAttribute('data-live') || stage.hasAttribute('data-moving') ||
    stage.dataset.view !== 'hero' || !point?.visible || point.x <= .02 || point.x >= .98;
  if (resumeFrameAction.hidden) return;
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const x = Math.max(8, Math.min(width - resumeFrameAction.offsetWidth - 8, point.x * width + 17));
  const y = Math.max(8, Math.min(height - resumeFrameAction.offsetHeight - 8, point.y * height + 3));
  resumeFrameAction.style.setProperty('--resume-x', x + 'px');
  resumeFrameAction.style.setProperty('--resume-y', y + 'px');
}

// Only the physical frame takes the camera across the room.
resumeFrameAction.addEventListener('click', async event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (resumeOpening || resumeDialog.open) {
    event.preventDefault();
    return;
  }
  resumeOpening = true;
  try {
    if (await navigate(undefined, { view: 'resume' }) && !resumeDialog.open) {
      resumeDialog.showModal();
      resumeDialog.addEventListener('close', () => benchButton.focus({preventScroll:true}), {once:true});
    }
  } finally {
    resumeOpening = false;
  }
});

for (const button of picoButtons) {
  button.addEventListener('click', () => selectBenchControl('pico', 'pico:' + button.dataset.picoMode));
}
for (const button of scopeButtons) {
  button.addEventListener('click', () => demo.querySelector('[data-instrument-action="' + button.dataset.scopeAction + '"]')?.click());
}
for (const button of windActionButtons) {
  button.addEventListener('click', () => selectBenchControl('utwind', button.dataset.windAction));
}

function positionSpoolMarker() {
  let point;
  if (!spoolInspector.hidden) {
    if (stage.hasAttribute('data-live')) {
      point = liveSpoolPositions[spoolPart];
    } else if (closeup.naturalWidth && !closeup.hidden) {
      const coordinates = spoolPositions[portrait.matches ? 'Vertical' : 'Hero']?.[spoolPart];
      if (coordinates) {
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        const scale = Math.max(w / closeup.naturalWidth, h / closeup.naturalHeight);
        const sw = closeup.naturalWidth * scale;
        const sh = closeup.naturalHeight * scale;
        point = { x: .5 + (coordinates[0] - .5) * sw / w, y: .5 + (coordinates[1] - .5) * sh / h, visible: true };
      }
    }
  }
  spoolMarker.hidden = !point?.visible || point.x < .025 || point.x > .975 || point.y < .025 || point.y > .975;
  if (!spoolMarker.hidden) {
    spoolMarker.style.setProperty('--spool-x', `${point.x * 100}%`);
    spoolMarker.style.setProperty('--spool-y', `${point.y * 100}%`);
    spoolMarker.style.setProperty('--spool-accent', spoolParts[spoolPart].accent);
  }
}

function updateSpoolControls() {
  for (const [part, button] of spoolButtons) button.setAttribute('aria-pressed', String(part === spoolPart));
  spoolDescription.textContent = spoolParts[spoolPart].description;
}

for (const [part, button] of spoolButtons) button.addEventListener('click', async () => {
  if (spoolPart === part || selected !== 'safespool') return;
  spoolPart = part;
  updateSpoolControls();
  if (stage.hasAttribute('data-live')) {
    scene.setDisplay('safespool', part);
  } else {
    await syncStillState('safespool');
  }
  positionSpoolMarker();
});
spoolJog.addEventListener('click', () => scene?.jogSpool());
spoolFeed.addEventListener('input', () => scene?.scrubSpool(Number(spoolFeed.value)));

function setMoving(moving, message = '') {
  stage.toggleAttribute('data-moving', moving);
  for (const button of rotationButtons) button.disabled = moving;
  windowButton.disabled = moving;
  certificateView.disabled = moving;
  displayFrames();
  for (const button of tour.querySelectorAll('button')) button.setAttribute('aria-disabled', String(moving));
  benchButton.disabled = moving;
  status.textContent = message;
  if (moving) {
    picoActions.hidden = true;
    scopeActions.hidden = true;
    windActions.hidden = true;
  }
  positionResumeFrame();
}

function setLoading(loading) {
  stage.toggleAttribute('data-loading', loading);
  stage.setAttribute('aria-busy', String(loading));
  if (loading) explore.hidden = true;
}

async function revealLive(showroom, version) {
  if (stage.hasAttribute('data-live')) return;
  const previousView = stage.dataset.view;
  if (previousView !== 'hero') {
    showroom.setMotion(false);
    await showroom.focus(previousView);
    showroom.setMotion(!still);
  }
  if (version !== navigation) return;
  fallbackFrame.hidden = true;
  closeup.hidden = true;
  explore.hidden = true;
  stage.setAttribute('data-live', '');
  stage.toggleAttribute('data-wind-bench', showroom.hasWindBench);
  windowButton.hidden = false;
  for (const button of [night,labels,zoomIn,zoomOut]) button.hidden = false;
  displayZoom();
  for (const button of rotationButtons) button.hidden = false;
  reset.hidden = false;
  setLoading(false);
  positionResumeFrame();
}

function showFallback() {
  fallbackFrame.hidden = false;
  setLoading(false);
  windowButton.hidden = false;
  night.hidden = false;
  explore.hidden = false;
}

function stillImage(project) {
  let id = project;
  if (project === 'safespool') id = spoolStill(spoolPart);
  if (project === 'can' && canReplay === 'anomaly') id = 'can-anomaly';
  return 'assets/img/quality-workshop-' + id + (portrait.matches ? '-portrait' : '') + '.webp';
}

const peek = document.createElement('div');
peek.className = 'object-preview';
peek.hidden = true;
peek.setAttribute('aria-hidden', 'true');
const peekTitle = document.createElement('strong');
const peekDetail = document.createElement('span');
peek.append(peekTitle, peekDetail);
stage.append(peek);

function hidePreview() { peek.hidden = true; }
function previewObject(id, x, y) {
  const project = projects[id];
  const lamp = id === 'light';
  const certificate = id === 'certificate-utek' ? 'UTEK Consulting' :
    id === 'certificate-cpr' ? 'First Aid & CPR/AED' : '';
  peek.hidden = (!project && !lamp && id !== 'resume' && !certificate) || photoDialog.open;
  if (peek.hidden) return;
  const rect = stage.getBoundingClientRect();
  const title = certificate || project?.title || (lamp ? 'Desk lights' : 'Résumé');
  if (peekTitle.textContent !== title) {
    peekTitle.textContent = title;
    peekDetail.textContent = certificate ? 'Enlarge certificate' :
      project?.discipline ?? (lamp ? 'Switch day and night' : 'Open the PDF');
  }
  peek.style.left = Math.max(8, Math.min(x - rect.left + 15, rect.width - peek.offsetWidth - 8)) + 'px';
  peek.style.top = (y - rect.top + peek.offsetHeight + 24 > rect.height ?
    y - rect.top - peek.offsetHeight - 14 : y - rect.top + 18) + 'px';
}

function loadShowroom() {
  if (scene) return Promise.resolve(scene);
  if (sceneLoading) return sceneLoading;
  explore.disabled = true;
  sceneLoading = import('./quality-scene.js')
    .then(({ createShowroom }) => createShowroom({
      mount: viewport,
      url: 'assets/models/workshop-studio.glb',
      night: stage.dataset.lighting === 'night',
      certificateImages,
      onCertificatePick: openCertificate,
      onPositions(next, orientation) {
        livePositions = next;
        if (orientation?.skyline) skyline.position(orientation.skyline);
        liveSpoolPositions = orientation?.spool ?? {};
        livePicoPositions = orientation?.pico ?? {};
        liveResumePosition = orientation?.resume;
        liveCertificates = orientation?.certificates ?? {};
        displayFrames();
        yaw = orientation?.yaw ?? 0;
        positionResumeFrame();
        if (stage.hasAttribute('data-live') && !markers.hidden) positionLiveMarkers();
        if (!spoolInspector.hidden) positionSpoolMarker();
        if (!picoActions.hidden) positionPicoControls();
      },
      onPick(id) {
        const key = id === 'grid' ? 'microgrid' : id;
        if (key === selected && !exhibit.hidden) return;
        navigate(key, { opener: indexButtons.get(key) });
      },
      onHover: previewObject,
      onLightPick: () => night.click(),
      onBenchControl: selectBenchControl,
      onResumePick: () => resumeFrameAction.click(),
      onSpoolProgress(percent) {
        const label = percent + '%';
        spoolFeed.value = String(percent);
        if (spoolFeedValue.textContent !== label) spoolFeedValue.textContent = label;
      },
    }))
    .then(showroom => {
      scene = showroom;
      sceneUnavailable = false;
      scene.setMotion(!still);
      scene.recommend(interest?.picks ?? []);
      scene.greet(interest?.employer ?? '');
      // Apply the latest choice before revealing the WebGL canvas.
      refreshLighting();
      return scene;
    })
    .catch(error => {
      sceneUnavailable = true;
      console.warn('Workshop model unavailable', error);
      return null;
    })
    .finally(() => {
      explore.disabled = false;
      sceneLoading = undefined;
    });
  return sceneLoading;
}

function loadStill(src) {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const image = new Image();
  image.src = src;
  const ready = image.decode().catch(() => { imageCache.delete(src); });
  imageCache.set(src, ready);
  return ready;
}

async function syncStillState(id) {
  if (stage.hasAttribute('data-live') || stage.hasAttribute('data-moving')) return;
  const url = stillImage(id);
  await loadStill(url);
  if (selected !== id || stage.hasAttribute('data-live') || stillImage(id) !== url) return;
  showStill(id, false);
}

function showStill(id, animate = !still) {
  const previous = closeup.hidden || !animate ? null : closeup.cloneNode(false);
  for (const animation of closeup.getAnimations()) animation.cancel();
  if (previous) {
    previous.classList.add('previous-closeup');
    closeup.before(previous);
  }
  if (!id) {
    closeup.hidden = true;
    if (previous) {
      previous.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease' })
        .finished.then(() => previous.remove(), () => previous.remove());
    }
    return;
  }
  closeup.src = stillImage(id);
  closeup.hidden = false;
  if (animate) {
    const transition = closeup.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 420, easing: 'cubic-bezier(.21,.68,.3,1)',
    });
    transition.finished.then(() => previous?.remove(), () => previous?.remove());
  }
}

figure.addEventListener('toggle', () => {
  if (figure.open && exhibitContent.scrollHeight > exhibitContent.clientHeight) {
    // Reveal the caption inside the station without scrolling the whole page.
    const extra = figure.getBoundingClientRect().bottom - exhibitContent.getBoundingClientRect().bottom;
    if (extra > 0) exhibitContent.scrollTop += extra + 10;
  }
});

function revealProject(id) {
  const project = projects[id];
  document.querySelector('#exhibit-title').textContent = project.title;
  // The first bench says hello. The next ones only point at the posting.
  const note = interest?.employer ? greeting(id) : null;
  if (note?.line) greeted ??= id;
  showGreeting(document.querySelector('#posting-note'), note?.line ? note : null, greeted === id);
  document.querySelector('#exhibit-discipline').textContent = project.discipline;
  document.querySelector('#exhibit-description').textContent = project.description;
  document.querySelector('#exhibit-link-label').textContent = project.evidence;
  exhibitLink.href = project.href.startsWith('#')
    ? window.portfolioURL('projects.html' + project.href) : new URL(project.href, location.href).origin === location.origin ? window.portfolioURL(project.href) : project.href;
  exhibitLink.querySelector('[aria-hidden]').textContent = '↗';
  viewUtek.hidden = id !== 'utek';
  demo.hidden = !demoProjects.has(id);
  const fromCover = new URLSearchParams(location.search).get('demo') === 'story';
  const newProject = fromCover || demo.dataset.project !== id;
  if (newProject) {
    demo.dataset.project = id;
    figure.open = false;
    figure.hidden = !project.image;
    figureSummary.textContent = project.figureLabel ?? 'View source figure';
    figureCaption.hidden = !project.figureCaption;
    figureCaption.textContent = project.figureCaption ?? '';
    if (project.image) {
      figureImage.src = project.image;
      figureImage.alt = project.alt;
      figure.querySelector('[data-photo]').setAttribute('aria-label','Enlarge photo · '+project.alt);
    } else {
      figureImage.removeAttribute('src');
    }
    demoState = undefined;
    windControls = undefined;
    demo.replaceChildren();
    const updateState = state => {
      if (id === 'aries' && state === 'aries:play') {
        showPractice(scene, still);
        return;
      }
      demoState = state;
      scene?.setDisplay(id, state);
      if (id === 'pico') {
        const mode = state.split(':')[1];
        for (const button of picoButtons) {
          button.setAttribute('aria-pressed', String(mode === button.dataset.picoMode));
        }
      }
      if (id === 'quality') {
        const [scenario, detail = ''] = state.split('|');
        const active = new Set([scenario, ...detail.split('+')]);
        for (const button of scopeButtons) {
          button.setAttribute('aria-pressed', String(active.has(button.dataset.scopeAction)));
        }
      }
      if (id === 'utwind') {
        for (const button of windActionButtons) {
          if (button.hasAttribute('aria-pressed')) {
            button.setAttribute('aria-pressed', String(button.dataset.windAction === 'case:' + state.caseId));
          }
        }
      }
      const scenario = id === 'can' ? instrumentScenario(state) : '';
      if (scenario && canReplay !== scenario) {
        canReplay = scenario;
        syncStillState(id);
      }
    };
    if (id === 'utwind') windControls = mountWindControls(demo, updateState);
    else if (!demo.hidden && !mountBenchControls(demo, id, updateState, fromCover)) mountInstrumentControls(demo, id, updateState);
  } else if (demoState) {
    scene?.setDisplay(id, demoState);
  }
  // Match the first view to the result a visitor followed from the cover.
  if (newProject && fromCover) {
    if (id === 'quality') {
      demo.querySelector('[data-instrument-action="sag"]').click();
      const reference = demo.querySelector('[data-instrument-action="compare"]');
      if (!reference.checked) reference.click();
    } else if (id === 'utwind') {
      const choice = new URLSearchParams(location.search).get('wind');
      windControls.activate('case:' + (['nominal','high'].includes(choice) ? choice : 'low'));
      windControls.activate('step:load');
    }
    const url = new URL(location.href);
    url.searchParams.delete('demo');
    url.searchParams.delete('wind');
    history.replaceState(history.state, '', url);
  }
  exhibit.hidden = false;
  windActions.hidden = id !== 'utwind' || !stage.hasAttribute('data-wind-bench');
  scopeActions.hidden = id !== 'quality' || !scene;
  if (id === 'safespool') {
    spoolInspector.hidden = false;
    spoolFeedControls.hidden = !scene;
    updateSpoolControls();
    scene?.setDisplay('safespool', spoolPart);
    positionSpoolMarker();
  }
  if (newProject) exhibitContent.scrollTop = 0;
  if (id === 'pico') positionPicoControls();
}

async function navigate(id, { opener, keyboard = false, restore = false, requestLive = false, view } = {}) {
  const project = Object.hasOwn(projects, id) ? projects[id] : undefined;
  if (id && !project) return;
  const roomView = ['window', 'resume', 'certificates'].includes(view) ? view : undefined;
  if (photoDialog.open) photoDialog.close();
  hidePreview();
  const replay = document.querySelector('#aries-replay');
  if (replay.open) replay.close();
  skyline.leave();
  const version = ++navigation;
  const step = route.indexOf(id);
  tour.hidden = step < 0;
  tourStart.hidden = step >= 0 || Boolean(roomView);
  tourPosition.textContent = step < 0 ? '' : (step + 1) + ' / ' + stops.length;
  if (id || roomView || selected || restore || stage.dataset.view !== 'hero') {
    document.querySelector('#stations').scrollIntoView({ block: 'start', behavior: still ? 'instant' : 'smooth' });
  }
  // A copied tour URL should land on the currently visible bench.
  // Keep a single history entry while stepping between stations.
  if (id && location.hash !== '#bench-' + id) {
    history.replaceState(null, '', '#bench-' + id);
    document.dispatchEvent(new CustomEvent('portfolio:route', {detail:{hash:location.hash}}));
  } else if (roomView === 'window') {
    history.replaceState(null, '', '#window');
  } else if (roomView === 'certificates') {
    if (location.hash !== '#bench-cpr') history.replaceState(null, '', '#certificates');
  } else if (!id && (location.hash.startsWith('#bench-') || location.hash === '#window' || location.hash === '#certificates')) {
    history.replaceState(null, '', '#workshop');
  }
  cancelOpeningPan();
  windControls?.stop();
  selected = id;
  // Set the receiving reel before choosing either the 3D view or its still.
  if (id === 'safespool' && new URLSearchParams(location.search).get('demo') === 'story') {
    spoolPart = 'takeup';
  }
  if (id === 'can' && demo.dataset.project !== id) canReplay = 'baseline';
  if (opener) returnFocus = opener;

  // The marker goes away during the flight. Keep keyboard focus on the same
  // exhibit in the toolbar until its project link is ready.
  if (keyboard && opener) index.querySelector('summary').focus({ preventScroll: true });
  index.open = false;
  const startingFocus = document.activeElement;
  for (const button of exhibitButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.exhibit === id));
  }
  reset.hidden = !scene && !id;
  exhibit.hidden = true;
  markers.hidden = true;
  certificateFrames.hidden = true;
  picoActions.hidden = true;
  scopeActions.hidden = true;
  windActions.hidden = true;
  spoolInspector.hidden = true;
  spoolMarker.hidden = true;
  if (id !== 'safespool') scene?.setDisplay('safespool', null);

  // Make the papers usable immediately, even on a slow connection. The live
  // camera takes over at the same wall when the room has finished loading.
  if (!scene && (id === 'utek' || roomView === 'certificates')) {
    stage.dataset.view = id ?? roomView;
    stageInstruction.textContent = 'Select a frame to enlarge the certificate.';
    if (id === 'utek') revealProject(id);
  }
  const shouldOpen = scene || sceneLoading || requestLive || !sceneUnavailable;
  if (shouldOpen) {
    if (!scene) setLoading(true);
    const destination = project?.title ?? ({ window: 'the window', resume: 'the résumé frame', certificates: 'the certificates' })[roomView] ?? 'the workshop';
    setMoving(true, scene ? 'Moving to ' + destination + '…' : 'Opening the live workshop…');
    const showroom = scene || await loadShowroom();
    if (version !== navigation) return;
    if (showroom) {
      await revealLive(showroom, version);
      if (version !== navigation) return;
      setMoving(true, project || roomView ? 'Moving to ' + destination + '…' : '');
      if (id || roomView) await showroom.focus(id ?? roomView);
      else await showroom.reset();
      if (version !== navigation) return;
      closeup.hidden = true;
    }
  }

  if (!scene) {
    showFallback();
    const stillProject = id === 'utek' ? undefined : id;
    if (stillProject) await loadStill(stillImage(stillProject));
    if (version !== navigation) return;
    showStill(stillProject);
  }

  displayZoom();
  labels.hidden = Boolean(id || roomView || !scene);
  stage.dataset.view = id ?? (roomView === 'resume' && !scene ? undefined : roomView) ?? 'hero';
  certificateView.setAttribute('aria-pressed', String(roomView === 'certificates'));
  if (!scene) {
    explore.hidden = roomView === 'window';
  }
  benchButton.hidden = stage.dataset.view === 'hero';
  windowButton.setAttribute('aria-pressed', String(stage.dataset.view === 'window'));
  if (id === 'utek' || roomView === 'certificates') {
    stageInstruction.textContent = 'Select a frame to enlarge the certificate.';
  } else if (project && scene) {
    stageInstruction.textContent = ({
      pico: 'Scrub to a sample and watch the scope and OLED.',
      aries: 'Play a practice shot or inspect the robot’s parts.',
      safespool: 'Run one pass or scrub the cable along the reels and guide.',
      quality: 'Compare the test waveform with the nominal reference on the scope.',
      can: 'Select a recorded frame to inspect it on the live monitor.',
      microgrid: 'Scrub the dispatch intervals and watch the screen and status LEDs.',
      utwind: 'Change input on the bench or use K1 and K2 to inspect startup.',
      trailhead: 'Trace a support case through input, decision, and output.',
    })[id] ?? 'Use the controls or click the display to switch scenarios.';
  } else if (stage.dataset.view === 'window') {
    stageInstruction.textContent = (scene ? 'Drag to look around. ' : '') + 'Watch the light on the CN Tower.';
    skyline.enter();
  } else if (stage.dataset.view === 'resume') {
    stageInstruction.textContent = 'Click the résumé frame to view and download it.';
  } else {
    stageInstruction.textContent = scene ? 'Choose a bench or drag to look around.' : 'Select an exhibit to see it up close.';
    if (interest?.employer) stageInstruction.textContent = greeting('').hello + ' The highlighted labels are the benches I picked for you.';
  }
  setMoving(false, !scene && sceneUnavailable && roomView !== 'window' ? 'Live 3D couldn’t open. You can still explore the exhibits.' : '');
  if (project) {
    revealProject(id);
    if (keyboard && (document.activeElement === startingFocus || document.activeElement === document.body)) {
      const actions = id === 'safespool' ? [spoolButtons.get(spoolPart)] :
        [viewUtek, ...scopeButtons, ...demo.querySelectorAll('button')];
      const firstControl = actions.find(action => action?.getClientRects().length) ?? exhibitLink;
      firstControl.focus({ preventScroll: !portrait.matches });
    }
  } else {
    markers.hidden = stage.dataset.view !== 'hero';
    if (scene && !markers.hidden) positionLiveMarkers();
    else positionStill();
    if (restore && (document.activeElement === startingFocus || document.activeElement === document.body)) {
      const target = returnFocus?.getClientRects().length ? returnFocus : index.querySelector('summary');
      target.focus({ preventScroll: true });
    }
  }
  return true;
}

for (const button of exhibitButtons) button.addEventListener('click', event => {
  const id = button.dataset.exhibit;
  if (id === selected && !exhibit.hidden) {
    index.open = false;
    index.querySelector('summary').focus({ preventScroll: true });
    return;
  }
  navigate(id, { opener: button, keyboard: event.detail === 0 });
});
tourStart.addEventListener('click', event => navigate(route[0], { opener: tourStart, keyboard: event.detail === 0 }));
for (const [selector, delta] of [['#previous', -1], ['#next', 1]]) {
  document.querySelector(selector).addEventListener('click', () => {
    if (stage.hasAttribute('data-moving')) return;
    const step = (route.indexOf(selected) + delta + stops.length) % stops.length;
    navigate(route[step]);
  });
}
document.querySelector('.back').addEventListener('click', () => navigate(undefined, { restore: true }));
reset.addEventListener('click', () => navigate());
benchButton.addEventListener('click', () => navigate(undefined, { opener: index.querySelector('summary'), restore: true }));
windowButton.addEventListener('click', () => navigate(undefined, { view: stage.dataset.view === 'window' ? 'hero' : 'window' }));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (index.open) {
    index.open = false;
    index.querySelector('summary').focus();
  } else if (skyline.close()) {
    return;
  } else if (selected) {
    navigate(undefined, { restore: true });
  } else if (resumeOpening || ['window', 'resume', 'certificates'].includes(stage.dataset.view)) {
    navigate();
  }
});
frame.addEventListener('load', positionStill);
closeup.addEventListener('load', positionSpoolMarker);
document.addEventListener('pointerdown', event => {
  if (!index.contains(event.target)) index.open = false;
});
portrait.addEventListener('change', () => {
  if (!scene && selected && !closeup.hidden) closeup.src = stillImage(selected);
});
new ResizeObserver(() => {
  positionStill();
  positionSpoolMarker();
  positionPicoControls();
  positionResumeFrame();
}).observe(stage);
rotationButtons.forEach((button, index) => button.addEventListener('click', () => scene?.look(index ? 1 : -1)));

explore.addEventListener('click', () => navigate(selected, { requestLive: true, view: stage.dataset.view }));
noMotion.addEventListener('change', event => {
  still = event.matches || document.documentElement.classList.contains('motion-off');
  scene?.setMotion(!still);
  skyline.setMotion(!still);
  if (event.matches) {
    for (const image of stage.querySelectorAll('.closeup')) {
      for (const animation of image.getAnimations()) animation.cancel();
    }
  }
});
function cancelOpeningPan() {
  const pointerId = openingPan?.pointerId;
  openingPan = undefined;
  stage.removeAttribute('data-pan-pending');
  if (pointerId != null && stage.hasPointerCapture(pointerId)) stage.releasePointerCapture(pointerId);
}

stage.addEventListener('pointerdown', event => {
  if (!stage.hasAttribute('data-pan-pending') || event.target.closest('button, a')) return;
  if (!event.isPrimary || event.button !== 0 || openingPan?.pointerId != null) return;
  openingPan = {
    pointerId: event.pointerId,
    x: event.clientX, y: event.clientY,
    dx: openingPan?.dx ?? 0, dy: openingPan?.dy ?? 0,
    moved: false,
  };
  stage.setPointerCapture(event.pointerId);
});

stage.addEventListener('pointermove', event => {
  if (openingPan?.pointerId !== event.pointerId) return;
  const dx = event.clientX - openingPan.x;
  const dy = event.clientY - openingPan.y;
  if (!openingPan.moved) {
    if (Math.abs(dx) + Math.abs(dy) < 5) return;
    if (event.pointerType === 'touch' && Math.abs(dy) >= Math.abs(dx)) return;
    openingPan.moved = true;
  }
  openingPan.x = event.clientX;
  openingPan.y = event.clientY;
  if (stage.hasAttribute('data-live')) scene.panBy(dx, dy);
  else {
    openingPan.dx += dx;
    openingPan.dy += dy;
  }
});

function endOpeningDrag(event) {
  if (openingPan?.pointerId === event.pointerId) openingPan.pointerId = undefined;
}
stage.addEventListener('pointerup', endOpeningDrag);
stage.addEventListener('pointercancel', endOpeningDrag);
stage.addEventListener('lostpointercapture', endOpeningDrag);

async function startOpeningView() {
  const version = navigation;
  stage.setAttribute('data-pan-pending', '');
  const showroom = await loadShowroom();
  if (version !== navigation) return;
  if (!showroom) {
    cancelOpeningPan();
    showFallback();
    markers.hidden = false;
    positionStill();
    stageInstruction.textContent = 'Select an exhibit to see it up close.';
    status.textContent = 'Live 3D couldn’t open. You can still explore the exhibits.';
    return;
  }

  // Keep the first drag even when the model finishes loading after release.
  if (openingPan?.dx || openingPan?.dy) showroom.panBy(openingPan.dx, openingPan.dy);
  stage.removeAttribute('data-pan-pending');
  if (openingPan?.pointerId == null) openingPan = undefined;
  await revealLive(showroom, version);
  if (version !== navigation) return;
  stageInstruction.textContent = 'Choose a bench or drag to look around.';
  markers.hidden = false;
  positionLiveMarkers();
}

function followAnchor() {
  if (location.hash === '#certificates' || location.hash === '#bench-cpr') {
    const enlarge = location.hash === '#bench-cpr';
    navigate(undefined, { view: 'certificates', opener: certificateView });
    if (enlarge) openCertificate('cpr', certificateView);
    return true;
  }
  if (location.hash === '#window') {
    navigate(undefined, { view: 'window' });
    return true;
  }
  const id = location.hash.match(/^#bench-([a-z]+)$/)?.[1];
  if (!stops.includes(id)) {
    if (location.hash === '#workshop' && (selected || stage.dataset.view !== 'hero')) navigate();
    return false;
  }
  if (selected !== id) navigate(id, { opener: indexButtons.get(id) });
  else document.querySelector('#stations').scrollIntoView();
  return true;
}
window.addEventListener('hashchange', followAnchor);
function recommend(profile) {
  interest = profile;
  route = tourOrder(stops, profile);
  const button = document.querySelector('#visit-button');
  button.toggleAttribute('data-focus', Boolean(profile));
  button.title = profile ? profile.label + ' · Change interests or make a pass' : 'Your visit';
  for (const b of exhibitButtons) {
    const rank = profile?.picks.indexOf(b.dataset.exhibit) ?? -1;
    if (rank < 0) delete b.dataset.pick;
    else b.dataset.pick = String(rank + 1);
  }
  scene?.recommend(profile?.picks ?? []);
  scene?.greet(profile?.employer ?? '');
}
recommend(interest);
function startRecommended(opener, keyboard = false) {
  const url = new URL(location.href);
  if (interest) url.searchParams.set('demo','story');
  else url.searchParams.delete('demo');
  url.searchParams.delete('wind');
  history.replaceState(history.state, '', url);
  navigate(interest?.picks[0], {opener, keyboard});
}
mountWelcome((profile, keyboard) => {
  recommend(profile);
  startRecommended(document.querySelector('#visit-button'), keyboard);
});
if (!followAnchor()) {
  if (interest && ['', '#workshop'].includes(location.hash)) {
    startRecommended(indexButtons.get(route[0]));
  } else {
    startOpeningView();
  }
}
