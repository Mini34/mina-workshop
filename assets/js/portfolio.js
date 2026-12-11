import { mountWave } from './portfolio-wave.js';
import { projects } from './projects.js';

const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

// An ideal charging circuit at the lower end of the observed time constants.
// All controls use milliseconds so that one time constant lands on an exact step.
const tau = 1076;
const charge = ms => 1 - Math.exp(-ms / tau);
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
  slider.setAttribute('aria-valuetext', elapsed);
  one('#charge-readout').firstChild.nodeValue = (100 * charge(ms)).toFixed(1);
  one('.scope .sample').setAttribute('cx', x);
  one('.scope .sample').setAttribute('cy', y);
  one('.scope .crosshair').setAttribute('d', 'M0 ' + y + 'H' + x + 'V240');
}
slider.addEventListener('input', sampleCharge);
sampleCharge();

const views = all('.view-switch button');
function viewInstrument(i) {
  one('#pico-media img').hidden = i !== 1;
  one('.scope').hidden = i !== 0;
  views.forEach((b,n) => b.setAttribute('aria-pressed', String(n === i)));
}
views.forEach((button,i) => button.addEventListener('click', () => viewInstrument(i)));
viewInstrument(0);
one('.view-switch').hidden = false;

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
  row.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange', revealEntry);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!event.defaultPrevented && link?.hash === location.hash &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) revealEntry();
});
revealEntry();

const chapters = all('.folio-nav div a').map(link => ({
  link, section: document.getElementById(link.hash.slice(1)),
}));
let scheduled = false;
function chapter() {
  scheduled = false;
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3;
  const current = atEnd ? chapters.at(-1) : chapters.findLast(c => c.section.getBoundingClientRect().top < innerHeight * .29);
  chapters.forEach(c => {
    if (c === current) c.link.setAttribute('aria-current','location');
    else c.link.removeAttribute('aria-current');
  });
}
function schedule() {
  if (!scheduled) requestAnimationFrame(chapter);
  scheduled = true;
}
window.addEventListener('scroll', schedule, {passive:true});
window.addEventListener('resize', schedule);
chapter();
mountWave(one('.contact-wave'));
