import { endpointFor, requestHeaders } from './collector.js';
// Anonymous, aggregate portfolio metrics. This module never sends URLs or identifiers.
const EVENT_VALUES = {
  pageview: new Set(['home', 'workbench', 'projects', 'research', 'about', 'contact', 'pico', 'ut-wind', 'other']),
  resume_download: new Set(['']),
  contact_click: new Set(['']),
  entry_open: new Set(['entry-pico', 'entry-aries', 'utwind-study', 'utek', 'safespool', 'power-quality', 'work-microgrid', 'work-can', 'work-trailhead']),
  project_dialog_open: new Set(['aries', 'pico', 'microgrid', 'quality', 'can', 'trailhead', 'other']),
  bench_visit: new Set(['pico', 'aries', 'utwind', 'utek', 'safespool', 'quality', 'microgrid', 'can', 'trailhead']),
  cover_scene: new Set(['stack', 'flux', 'bloom']),
  scroll_milestone: new Set(['25', '50', '75', '100']),
};

const pageNames = new Map([
  ['/pico.html', 'pico'], ['/ut-wind.html','ut-wind'],
  ['/', 'home'], ['/index.html', 'home'], ['/workbench.html', 'workbench'],
  ['/research.html', 'research'], ['/projects.html', 'projects'], ['/about.html', 'about'], ['/contact.html', 'contact'],
]);

function privacyOptOut() {
  return navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes' ||
    window.doNotTrack === '1' || navigator.globalPrivacyControl === true || window.globalPrivacyControl === true;
}

function endpoint() {
  const configured = document.querySelector('meta[name="portfolio-analytics-endpoint"]')?.content.trim();
  if (configured) return configured;
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '[::1]') {
    return new URL('/collect', location.origin).href;
  }
  return endpointFor('collect');
}

const collector = endpoint();

/** Record one event with a bounded, non-identifying value. */
export function track(name, value = '') {
  if (privacyOptOut() || !collector || !Object.hasOwn(EVENT_VALUES, name)) return false;
  const normalized = value == null ? '' : String(value);
  if (!EVENT_VALUES[name].has(normalized)) return false;
  const payload = JSON.stringify({ event: name, value: normalized });
  try {
    const mode = new URL(collector, location.href).origin === location.origin ? 'same-origin' : 'cors';
    fetch(collector, {
      method: 'POST', body: payload, headers: requestHeaders(collector), mode,
      keepalive: true, redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer',
    }).catch(() => {});
    return true;
  } catch { return false; }
}

function routePage() {
  const file=location.pathname.split('/').at(-1);
  return pageNames.get('/'+file) ?? 'other';
}

function trackBench(hash = location.hash) {
  const match = /^#bench-([a-z-]+)$/.exec(hash);
  if (match) track('bench_visit', match[1]);
}

track('pageview', routePage());
trackBench();

window.addEventListener('hashchange', () => trackBench());
document.addEventListener('portfolio:route', event => {
  const hash = event.detail?.hash;
  if (typeof hash === 'string') trackBench(hash);
});
document.addEventListener('portfolio:analytics', event => {
  const { name, value = '' } = event.detail ?? {};
  track(name, value);
});

document.addEventListener('click', event => {
  const link = event.target instanceof Element ? event.target.closest('a') : null;
  if (link?.hasAttribute('download') && link.pathname.endsWith('/mina-soliman-resume.pdf')) track('resume_download');
  if (link?.closest('.contact-routes')) {
    try {
      if (new URL(link.href, location.href).origin !== location.origin) track('contact_click');
    } catch { /* Ignore malformed links without retaining their contents. */ }
  }
});
document.addEventListener('toggle', event => {
  const details = event.target;
  if (!(details instanceof HTMLDetailsElement) || !details.open) return;
  const entry = details.matches('.entry') ? details : details.closest('.entry');
  const id = entry?.id || details.id;
  if (EVENT_VALUES.entry_open.has(id)) track('entry_open', id);
}, true);

const dialog = document.querySelector('#project-dialog');
if (dialog) {
  const opened = () => {
    const id = location.hash.match(/^#project-([a-z-]+)$/)?.[1] || 'other';
    track('project_dialog_open', EVENT_VALUES.project_dialog_open.has(id) ? id : 'other');
  };
  new MutationObserver(records => {
    if (records.some(record => record.attributeName === 'open') && dialog.open) opened();
  }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  if (dialog.open) opened();
}

const cover = document.querySelector('.cover');
if (cover) {
  let lastScene = '';
  const sceneObserver = new MutationObserver(() => {
    const scene = cover.dataset.mode;
    if (scene && scene !== lastScene) { lastScene = scene; track('cover_scene', scene); }
  });
  sceneObserver.observe(cover, { attributes: true, attributeFilter: ['data-mode'] });
  if (cover.dataset.mode) { lastScene = cover.dataset.mode; track('cover_scene', lastScene); }

  let lastMilestone = 0;
  let ticking = false;
  const sampleScroll = () => {
    ticking = false;
    const range = document.documentElement.scrollHeight - innerHeight;
    if (!cover.hasAttribute('data-animated') || range <= 0) return;
    const progress = scrollY >= range-1 ? 1 : Math.max(0,scrollY / range);
    for (const milestone of [25, 50, 75, 100]) {
      if (progress >= milestone / 100 && milestone > lastMilestone) {
        lastMilestone = milestone;
        track('scroll_milestone', String(milestone));
      }
    }
  };
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(sampleScroll); }
  }, { passive: true });
}
