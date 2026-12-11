import { projects } from './projects.js';
import { mountMicrogrid, mountWaveform } from './demos.js';

const view = document.querySelector('#workshop-view');
const mount = document.querySelector('#gl-scene');
const stationNav = document.querySelector('#scene-stations');
const stations = new Map(Array.from(stationNav.querySelectorAll('[data-project]'), link => [link.dataset.project, link]));
const projectDialog = document.querySelector('#project-dialog');
const photoDialog = document.querySelector('#photo-dialog');
const panel = document.querySelector('#panel-body');
const photo = document.querySelector('#large-photo');
const photoCaption = document.querySelector('#photo-caption');
const status = document.querySelector('#scene-status');
const labelControl = document.querySelector('#labels');
const motionControl = document.querySelector('#motion');
const sceneMode = document.querySelector('#scene-mode');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let scene;
let activeProject;
let projectOpener;
let photoOpener;
let photoButtons = [];
let motionEnabled = !reducedMotion.matches;

const roleViews = new Map([
  ['power', ['microgrid', 'quality', 'pico', 'Explore outage dispatch, voltage sags, and how I checked electrical measurements.']],
  ['hardware', ['pico', 'aries', 'can', 'Start with the physical bench prototype, then see the robot and embedded-network test work.']],
  ['buildings', ['quality', 'microgrid', 'pico', 'Start with power quality and see how a grid interruption changes modeled electrical service.']],
  ['infrastructure', ['microgrid', 'aries', 'quality', 'Explore service continuity, materials and design changes, and the assumptions behind each project.']],
  ['operations', ['pico', 'aries', 'microgrid', 'Start with measurement and calibration, then see how the team responded to issues in testing.']],
  ['technical-sales', ['pico', 'microgrid', 'aries', 'Start with a bench tool and try a live demo that makes the system’s constraints visible.']],
  ['policy', ['microgrid', 'quality', 'pico', 'Explore the trade-off between battery limits and service continuity in a transparent scenario.']],
]);

function setRoleView() {
  const focus = new URLSearchParams(location.search).get('focus');
  const role = roleViews.get(focus);
  if (!role) return;
  const [first, second, third, summary] = role;
  const cards = document.querySelector('#project-grid');
  const order = [first, second, third];
  const remainder = [...cards.children].filter(card => !order.includes(card.dataset.card));
  const prioritized = order.map(key => cards.querySelector(`[data-card="${key}"]`));
  cards.append(...prioritized, ...remainder);
  document.querySelector('#role-summary').textContent = summary;
  const lead = document.querySelector('#role-start');
  lead.href = `#project-${first}`;
  lead.dataset.project = first;
  lead.textContent = `Start with ${projects[first].title}`;
  document.querySelector('#role-intro').hidden = false;
}

function projectFromHash() {
  const key = /^#project-([a-z]+)$/.exec(location.hash)?.[1];
  return key && Object.hasOwn(projects, key) ? key : null;
}

function showPhoto(index) {
  const item = photoButtons[index];
  if (!item) return;
  const source = item.querySelector('img');
  photo.src = item.dataset.photo;
  photo.alt = source.alt;
  photoCaption.textContent = `${index + 1} of ${photoButtons.length} · ${item.closest('figure').querySelector('figcaption').textContent}`;
  photoDialog.dataset.photoIndex = index;
  if (!photoDialog.open) {
    photoOpener = item;
    photoDialog.showModal();
  }
}

function stepPhoto(direction) {
  const index = Number(photoDialog.dataset.photoIndex);
  showPhoto((index + direction + photoButtons.length) % photoButtons.length);
}

const photoToolbar = photoDialog.querySelector('form');
const backPhoto = document.createElement('button');
const nextPhoto = document.createElement('button');
for (const [button, direction, name] of [[backPhoto, -1, 'Previous image'], [nextPhoto, 1, 'Next image']]) {
  button.className = 'dialog-close';
  button.type = 'button';
  button.textContent = name;
  button.addEventListener('click', () => stepPhoto(direction));
}
photoToolbar.prepend(backPhoto, nextPhoto);
photoDialog.addEventListener('keydown', event => {
  if (photoButtons.length < 2) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
  }
});
photoDialog.addEventListener('close', () => {
  photo.removeAttribute('src');
  photoOpener?.focus({ preventScroll: true });
});

function openProject(key, origin = null) {
  const item = projects[key];
  if (!item || key === activeProject && projectDialog.open) return;
  if (!projectDialog.open) projectOpener = origin;
  activeProject = key;
  document.querySelector('#panel-category').textContent = item.category;
  document.querySelector('#panel-title').textContent = item.title;
  document.querySelector('#panel-summary').textContent = item.summary;
  panel.innerHTML = item.html;
  photoButtons = [...panel.querySelectorAll('[data-photo]')];
  backPhoto.hidden = nextPhoto.hidden = photoButtons.length < 2;
  for (const [index, button] of photoButtons.entries()) {
    button.setAttribute('aria-label', `Enlarge photo: ${button.querySelector('img').alt}`);
    button.addEventListener('click', () => showPhoto(index));
  }
  if (key === 'microgrid') mountMicrogrid(panel.querySelector('#microgrid-demo'));
  if (key === 'quality') mountWaveform(panel.querySelector('#waveform-demo'));
  const copy = document.createElement('button');
  copy.className = 'copy-project';
  copy.type = 'button';
  copy.textContent = 'Copy project link';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      copy.textContent = 'Link copied';
    } catch {
      const address = document.createElement('input');
      address.className = 'share-address';
      address.type = 'text';
      address.readOnly = true;
      address.value = location.href;
      address.setAttribute('aria-label', 'Direct project address');
      copy.replaceWith(address);
      address.select();
    }
  });
  let actions = panel.querySelector('.project-actions');
  if (!actions) {
    actions = document.createElement('div');
    actions.className = 'project-actions';
    panel.append(actions);
  }
  actions.append(copy);
  scene?.focus(key);
  if (!projectDialog.open) projectDialog.showModal();
  projectDialog.scrollTop = 0;
}

function goToProject(key, origin) {
  if (!Object.hasOwn(projects, key)) return;
  if (projectFromHash() !== key) {
    const url = new URL(location.href);
    url.hash = `project-${key}`;
    history.pushState({ workshopProject: true }, '', url);
  }
  openProject(key, origin);
}

function syncRoute() {
  const key = projectFromHash();
  if (key) openProject(key);
  else if (projectDialog.open) projectDialog.close();
}

document.addEventListener('click', event => {
  const opener = event.target.closest('a[data-project]');
  if (!opener || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  goToProject(opener.dataset.project, opener);
});
window.addEventListener('popstate', syncRoute);
window.addEventListener('hashchange', syncRoute);
projectDialog.addEventListener('close', () => {
  if (photoDialog.open) photoDialog.close();
  activeProject = null;
  scene?.reset();
  if (projectFromHash()) {
    if (history.state?.workshopProject) history.back();
    else {
      const url = new URL(location.href);
      url.hash = '';
      history.replaceState(null, '', url);
    }
  }
  projectOpener?.focus({ preventScroll: true });
});

for (const dialog of [projectDialog, photoDialog]) {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}

function positionStations(positions) {
  for (const [key, point] of Object.entries(positions)) {
    const station = stations.get(key);
    if (!station) continue;
    station.hidden = !point.visible;
    const padding = Math.min(.28, (station.offsetWidth / 2 + 8) / view.clientWidth);
    station.style.setProperty('--x', `${Math.max(padding, Math.min(1 - padding, point.x)) * 100}%`);
    station.style.setProperty('--y', `${Math.max(.3, Math.min(.9, point.y)) * 100}%`);
  }
}

const sceneButtons = {
  'view-left': () => scene.look(-1),
  'view-right': () => scene.look(1),
  'view-reset': () => scene.reset(),
};
for (const [id, handler] of Object.entries(sceneButtons)) {
  document.getElementById(id).addEventListener('click', handler);
}

function useIllustration() {
  delete view.dataset.live;
  for (const station of stations.values()) {
    station.hidden = false;
    station.style.removeProperty('--x');
    station.style.removeProperty('--y');
  }
  for (const id of Object.keys(sceneButtons)) document.getElementById(id).hidden = true;
  motionControl.hidden = true;
  status.lastChild.textContent = 'Illustrated workshop';
  sceneMode.setAttribute('aria-pressed', 'false');
  sceneMode.textContent = 'Explore in 3D';
  scene?.dispose();
  scene = null;
}

sceneMode.addEventListener('click', async () => {
  if (scene) {
    useIllustration();
    return;
  }
  sceneMode.disabled = true;
  sceneMode.textContent = 'Opening 3D…';
  try {
    const { createWorkshop } = await import('./scene.js');
    scene = createWorkshop({ mount, onPositions: positionStations, onInteraction: key => goToProject(key, stations.get(key)) });
    view.dataset.live = '';
    status.lastChild.textContent = 'Drag to explore';
    for (const id of Object.keys(sceneButtons)) document.getElementById(id).hidden = false;
    sceneMode.setAttribute('aria-pressed', 'true');
    sceneMode.textContent = 'Illustrated view';
    motionControl.hidden = false;
    motionControl.textContent = motionEnabled ? 'Pause motion' : 'Enable motion';
    scene.setMotion(motionEnabled);
    if (activeProject) scene.focus(activeProject);
  } catch {
    mount.replaceChildren();
    useIllustration();
    status.lastChild.textContent = '3D unavailable on this device';
    sceneMode.textContent = 'Retry 3D view';
  } finally {
    sceneMode.disabled = false;
  }
});

sceneMode.hidden = false;
labelControl.hidden = false;
labelControl.addEventListener('click', () => {
  const shown = labelControl.getAttribute('aria-pressed') === 'true';
  labelControl.setAttribute('aria-pressed', String(!shown));
  labelControl.textContent = shown ? 'Labels off' : 'Labels on';
  stationNav.hidden = shown;
});
motionControl.addEventListener('click', () => {
  motionEnabled = !motionEnabled;
  scene?.setMotion(motionEnabled);
  motionControl.textContent = motionEnabled ? 'Pause motion' : 'Enable motion';
});
reducedMotion.addEventListener('change', event => {
  motionEnabled = !event.matches;
  scene?.setMotion(motionEnabled);
  motionControl.textContent = motionEnabled ? 'Pause motion' : 'Enable motion';
});
setRoleView();
syncRoute();
