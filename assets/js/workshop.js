import { bindPhotoGallery, photoDialog } from './photo-viewer.js';
import { projectModels } from './plot-data.js';
import { projects } from './projects.js';
import { mountMicrogrid, mountWaveform } from './demos.js';

const projectDialog = document.querySelector('#project-dialog');
const panel = document.querySelector('#panel-body');
let activeProject;
let demoPlayer;
let projectOpener;

function projectFromHash(hash = location.hash) {
  const key = /^#project-([a-z]+)$/.exec(hash)?.[1];
  return key && Object.hasOwn(projects, key) ? key : null;
}

function openProject(key, origin = null) {
  const item = projects[key];
  if (!item || key === activeProject && projectDialog.open) return;
  if (!projectDialog.open) projectOpener = origin;
  activeProject = key;
  document.querySelector('#panel-category').textContent = item.category;
  document.querySelector('#panel-title').textContent = item.title;
  document.querySelector('#panel-summary').textContent = item.summary;
  demoPlayer?.destroy();
  demoPlayer = null;
  panel.innerHTML = item.html;
  bindPhotoGallery(panel);
  if (key === 'microgrid') demoPlayer = mountMicrogrid(panel.querySelector('#microgrid-demo'));
  if (key === 'quality') demoPlayer = mountWaveform(panel.querySelector('#waveform-demo'));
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
  if (projectModels[key]) {
    const lab = document.createElement('a');
    lab.className = 'try-study';
    const url = new URL(location.href);
    url.searchParams.set('model',projectModels[key]);
    url.hash='study';
    lab.href = url.href;
    lab.textContent = 'Try a related model ↗';
    actions.append(lab);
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
  demoPlayer?.destroy();
  demoPlayer = null;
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

projectDialog.addEventListener('click', event => {
  if (event.target !== projectDialog) return;
  const bounds = projectDialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) projectDialog.close();
});

syncRoute();
