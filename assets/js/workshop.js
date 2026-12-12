import { projects } from './projects.js';
import { mountMicrogrid, mountWaveform } from './demos.js';

const projectDialog = document.querySelector('#project-dialog');
const photoDialog = document.querySelector('#photo-dialog');
const panel = document.querySelector('#panel-body');
const photo = document.querySelector('#large-photo');
const photoCaption = document.querySelector('#photo-caption');
let activeProject;
let projectOpener;
let photoOpener;
let photoButtons = [];

function projectFromHash(hash = location.hash) {
  const key = /^#project-([a-z]+)$/.exec(hash)?.[1];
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
  const opener = event.target.closest('a[href^="#project-"]');
  if (!opener || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const key = projectFromHash(opener.hash);
  if (!key) return;
  event.preventDefault();
  goToProject(key, opener);
});
window.addEventListener('popstate', syncRoute);
window.addEventListener('hashchange', syncRoute);
projectDialog.addEventListener('close', () => {
  if (photoDialog.open) photoDialog.close();
  activeProject = null;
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

syncRoute();
