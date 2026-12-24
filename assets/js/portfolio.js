import { attachTracePlayer, playControl, revealTraces } from './trace-player.js';
import { previewPath } from './trace-previews.js';
import { mountStudy } from './study-view.js';
import { modelFor } from './plot-data.js';
import { enhancePhotos } from './photo-viewer.js';
import { chargeFraction } from './pico-model.js';
import { projects } from './projects.js';
import { focusKeys, getVisit, profiles, projectURL, setFocus } from './visitor-profiles.js';
import { greeting, showGreeting } from './employer-visit.js';

const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

const visit = getVisit();
const focusSelect = one('#interest-focus');
const options = focusKeys.includes(visit.focus) || !visit.profile ? focusKeys : [...focusKeys, visit.focus];
for (const key of options) {
  const option = document.createElement('option');
  option.value = key;
  option.textContent = ({hardware:'Electronics & embedded',robotics:'Robotics & mechanical',software:'Software & automation',consulting:'Consulting'})[key] ?? profiles[key].label;
  focusSelect.append(option);
}
focusSelect.value = visit.focus;
focusSelect.addEventListener('change', () => {
  setFocus(focusSelect.value);
});

const exhibitData = {
  utwind: { title: 'UT Wind Converter', bench: 'bench-utwind', category: 'Power electronics', copy: 'Archived LTspice runs show the 20 V input qualifying the load at about 9.27 ms. At 68 V, the load stays disconnected through 18 ms.' },
  pico: { title: 'Pico 2 W Bench Tool', bench: 'bench-pico', category: 'Instrumentation · prototype', copy: 'I built a five-mode bench instrument around a Raspberry Pi Pico 2 W and calibrated voltage at five points. The prototype measured RC time constants of 1.076–1.079 seconds.' },
  quality: { title: 'Power Quality Lab', photo: 'assets/img/quality-workshop-quality.webp', bench: 'bench-quality', category: 'Signal analysis', copy: 'I built a waveform lab to estimate RMS voltage and frequency, then classify sags and swells against a 120 V reference.' },
  aries: { title: 'Aries', bench: 'bench-aries', category: 'Competition robotics', copy: 'Our FTC robot carried up to three game balls. We widened the intake wheels and thinned the spoke walls so they could flex around the balls.' },
  microgrid: { title: 'Microgrid Controller', photo: 'assets/img/quality-workshop-microgrid.webp', bench: 'bench-microgrid', category: 'Energy simulation', copy: 'I simulated how solar, storage and grid imports meet demand across eight intervals during an outage, with unserved load recorded explicitly.' },
  safespool: { title: 'SafeSpool', photo: 'assets/img/quality-workshop-safespool.webp', bench: 'bench-safespool', category: 'Mechanical design', copy: 'Our team designed a guarded cable respooling cell in CAD. We checked the dancer pulleys, traverse carriage and guard fit. The machine remains untested.' },
  can: { title: 'CAN Bus Anomaly Lab', photo: 'assets/img/quality-workshop-can.webp', bench: 'bench-can', category: 'Embedded networks', copy: 'I compared synthetic vehicle traffic with a baseline to flag unexpected identifiers, timing changes and counter errors.' },
  trailhead: { title: 'Trailhead Support API', photo: 'assets/img/quality-workshop-trailhead.webp', bench: 'bench-trailhead', category: 'Backend software', copy: 'I built a FastAPI service that cites policy sources and routes billing disputes to a person for review.' },
  utek: { title: 'UTEK Consulting', photo: 'assets/img/utek-consulting-2026.webp', alt: 'Mina Soliman’s UTEK Certificate of Achievement for third place in Consulting, November 22, 2026.', bench: 'bench-utek', category: '3rd place · 2026', copy: 'Our team placed third in U of T Engineering Kompetitions Consulting with a power-supply proposal for a hypothetical 100 MW data centre.' },
};

const asPortfolioURL = href => href.startsWith('#') ? href : window.portfolioURL(href);

// Pico, UT Wind and Aries have their own cards in the page. Other projects
// get a plain one when an interest features them.
function makeFeature(id, lead) {
  const data = exhibitData[id];
  const article = document.createElement('article');
  article.className = 'feature focus-lead';
  article.id = 'work-focus-' + id;
  article.dataset.exhibit = id;
  article.setAttribute('aria-labelledby', `focus-${id}-heading`);
  article.innerHTML = `<div class="feature-visual"><div class="feature-media"><img src="${data.photo}" alt="${data.alt || 'Illustrative workbench view of '+data.title}" ${lead ? 'fetchpriority="high"' : 'loading="lazy"'}></div></div><div class="feature-copy"><p class="folio-label"><span></span> ${data.category}</p><h3 id="focus-${id}-heading">${data.title}</h3><p>${data.copy}</p><div class="folio-actions"><a href="${asPortfolioURL(projectURL(id))}">Project details <span aria-hidden="true">↗</span></a><a class="open-bench" href="${asPortfolioURL('workbench.html#' + data.bench)}">Open in 3D <span aria-hidden="true">↗</span></a></div></div>`;
  if (id==='utek') {
    const media = article.querySelector('.feature-media');
    const photo = media.querySelector('img');
    photo.setAttribute('data-center-zoom','');
    media.classList.add('build-photos');
    enhancePhotos(media);
  }
  return article;
}

function numberFeatures() {
  all('#selected-work > .feature:not([hidden])').forEach((feature, index) => {
    feature.classList.toggle('reverse', index % 2 === 1);
    feature.querySelector('.folio-label > span').textContent = String(index+1).padStart(2,'0');
  });
}

function configureVisit() {
  const profile = visit.profile;
  const summary = one('#role-summary');
  const picksNav = one('#role-picks');
  const picked = profile?.picks?.filter(id => exhibitData[id]).slice(0, 3) ?? [];
  if (visit.focus && profile) {
    const heading = one('#selected-title');
    const label = ({power:'Power',hardware:'Electronics',robotics:'Robotics',software:'Software',consulting:'Consulting'})[visit.focus] || profile.label;
    const emphasis = document.createElement('em');
    emphasis.textContent = 'projects';
    heading.replaceChildren(document.createTextNode(label + ' '), emphasis);
    summary.textContent = profile.summary;
    if (profile.employer) {
      emphasis.textContent = greeting('').hello.slice(4);
      heading.replaceChildren('Hey ', emphasis);
      summary.textContent = 'I put these three projects first with your posting in mind.';
    }
    picksNav.replaceChildren(...picked.map(id => {
      const link = document.createElement('a');
      link.href = asPortfolioURL(projectURL(id));
      link.textContent = exhibitData[id].title;
      return link;
    }));
    picksNav.hidden = false;
  }
  const featureArea = one('#selected-work');
  const featured = new Map(all('#selected-work > .feature').map(article => [article.dataset.exhibit, article]));
  const shown = picked.length ? picked : [...featured.keys()];
  shown.forEach((id, index) => {
    const article = featured.get(id) ?? makeFeature(id, index === 0);
    featureArea.append(article);
    if (profile?.employer) {
      const note = document.createElement('p');
      note.className = 'employer-note';
      showGreeting(note, greeting(id), false);
      article.querySelector('.folio-label').after(note);
    }
  });
  for (const [id, article] of featured) article.hidden = !shown.includes(id);
  numberFeatures();
  if (!visit.focus) {
    const intro = one('#role-summary');
    intro.textContent = 'A prototype, a converter study and a robot built to solve a real intake problem.';
  }
}
configureVisit();

// A direct link still opens a card that the chosen interest leaves out.
function revealFeature() {
  const card = document.getElementById(location.hash.slice(1));
  if (!card?.matches('.feature[hidden]')) return;
  card.hidden = false;
  one('#selected-work').append(card);
  numberFeatures();
  card.scrollIntoView({block:'start',behavior:'instant'});
}
window.addEventListener('hashchange', revealFeature);
revealFeature();

// An ideal charging circuit at the lower end of the observed time constants.
// All controls use milliseconds so that one time constant lands on an exact step.
const charge = ms => chargeFraction(ms / 1000);
const slider = one('#charge-time');
const trace = one('.scope .curve');
const heightAt = ms => 235 - 225 * charge(ms);
trace.setAttribute('d', Array.from({length:301}, (_,i) =>
  (i ? 'L' : 'M') + 2*i + ' ' + heightAt(i*slider.max/300).toFixed(2)).join(' '));

function sampleCharge() {
  const ms = slider.valueAsNumber;
  const x = 600 * ms / slider.max, y = heightAt(ms);
  const elapsed = (ms/1000).toFixed(3) + ' s';
  one('#elapsed').textContent = elapsed;
  slider.setAttribute('aria-valuetext', elapsed+', '+(100*charge(ms)).toFixed(1)+' percent in the ideal model');
  one('#charge-readout').firstChild.nodeValue = (100 * charge(ms)).toFixed(1);
  one('.scope .sample').setAttribute('cx', x);
  one('.scope .sample').setAttribute('cy', y);
  one('.scope .crosshair').setAttribute('d', 'M0 ' + y + 'H' + x + 'V240');
}
const chargePlay=playControl('charging curve');
one('.scope-range label').classList.add('trace-hidden-label');
one('.scope-range').prepend(chargePlay);
const chargePlayer=attachTracePlayer({
  input:slider, surface:one('.scope svg'), button:chargePlay, render:sampleCharge, duration:5380,
});
sampleCharge();

const views = all('.view-switch button');
function viewInstrument(i) {
  if (i === 1) chargePlayer.stop();
  one('#pico-media img').hidden = i !== 1;
  one('.scope').hidden = i !== 0;
  views.forEach((b,n) => b.setAttribute('aria-pressed', String(n === i)));
}
views.forEach((button,i) => button.addEventListener('click', () => viewInstrument(i)));
viewInstrument(visit.brief==='calibration' ? 0 : 1);
one('.view-switch').hidden = false;

// The comparison uses the same voltage scale and time window on both rows.
// Following either one opens that run with its full-resolution samples.
for (const track of all('.graphic-track')) {
  const ns='http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','2 0 60 28');
  svg.setAttribute('preserveAspectRatio','none');
  const path = document.createElementNS(ns,'path');
  path.setAttribute('d',previewPath(track.dataset.run));
  path.setAttribute('class','graphic-line');
  svg.append(path);
  track.prepend(svg);
  revealTraces(track);
}

// Keep the carousel and the case study on the same set of original photographs.
const gallery = document.createElement('template');
gallery.innerHTML = projects.aries.html;
const photos = [...gallery.content.querySelectorAll('[data-photo] img')];
const robot = one('#aries-frame');
const lead = robot.getAttribute('src');
const captions = {
  'aries-front.jpg': 'Competition',
  'aries.jpg': 'Chassis assembly',
  'chassis.jpg': 'Chassis plates',
  'midtake.jpg': 'Ball path',
  'capacity.jpg': 'CAD layout',
};
photos.sort((a,b) => Number(b.getAttribute('src') === lead) - Number(a.getAttribute('src') === lead));
let photoIndex = 0;
const twoDigits = n => String(n).padStart(2, '0');
function stepPhoto(step) {
  photoIndex = (photoIndex + step + photos.length) % photos.length;
  const source = photos[photoIndex];
  robot.src = source.getAttribute('src');
  robot.alt = source.alt;
  robot.classList.toggle('fit', photoIndex !== 0);
  const caption = captions[robot.src.split('/').pop()] ?? '';
  one('#aries-caption').textContent = twoDigits(photoIndex + 1) + ' / ' + twoDigits(photos.length) + '   ' + caption;
}
all('.frame-nav button').forEach((button,i) => button.addEventListener('click', () => stepPhoto(i ? 1 : -1)));
stepPhoto(0);
one('.frame-nav').hidden = false;

const filters = all('.index-tools button');
const rows = all('.entry');
const count = one('.archive .folio-label');
count.setAttribute('aria-live', 'polite');
function filter(area) {
  let total = 0;
  rows.forEach(row => {
    row.hidden = area !== 'all' && row.dataset.area !== area;
    if (!row.hidden) total++;
  });
  filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === area)));
  count.textContent = twoDigits(total) + ' projects';
}
filters.forEach(button => button.addEventListener('click', () => filter(button.dataset.filter)));
one('.index-tools').hidden = false;

// A workbench link can point to a project excluded by a previous filter.
function revealEntry() {
  const target = document.getElementById(location.hash.slice(1));
  const row = target?.closest('.entry');
  if (!row) return;
  if (row.hidden) filter('all');
  row.querySelector('details').open = true;
  row.scrollIntoView({block:'start',behavior:'instant'});
}
window.addEventListener('hashchange', revealEntry);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!event.defaultPrevented && link?.hash === location.hash &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) revealEntry();
});

// Keep old project destinations intact. Open the appropriate public model
// when following a project dialog or arriving from an engineering selection.
const modelSection = one('#study');
const preferModel = () => modelFor(visit,new URLSearchParams(location.search).get('model'));
const modelPanel = mountStudy(modelSection,{
  kind:preferModel(), selectable:true,
  onChoose(kind) {
    const url = new URL(location.href);
    url.searchParams.set('model',kind);
    url.hash = 'study';
    history.replaceState(history.state,'',url);
  }
});
one('.model-link').hidden = false;
function revealStudy() {
  if (location.hash !== '#study') return;
  const id = preferModel();
  if (modelSection.dataset.model !== id) modelPanel.present(id);
  requestAnimationFrame(()=>{
    if (location.hash==='#study') modelSection.scrollIntoView({behavior:'instant'});
  });
}
window.addEventListener('hashchange',revealStudy);
window.addEventListener('popstate',revealStudy);
revealStudy();
revealEntry();
