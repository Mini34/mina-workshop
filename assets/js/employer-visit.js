// What the rest of the site knows about someone who came through a private employer page.
// The tab keeps the greeting, the duties and the project order. This browser keeps only the
// way back, for 90 days. Nothing here is ever sent anywhere.
const tabKey = 'employer-visit', deviceKey = 'employer-page', keepFor = 90 * 864e5;
// The full address of a published page, with its key. site.js checks the same shape.
const pageLink = /^\/for(?:\.html)?#[a-z0-9-]+-[\w-]{21}[AQgw]$/;
const line = (value, limit) =>
  typeof value === 'string' && value.trim() && value.length <= limit && !/[\u0000-\u001f\u007f]/.test(value) ? value : '';

// Storage can be blocked, full or edited by hand. None of that may stop a page.
function load(name, key) {
  try { return JSON.parse(globalThis[name].getItem(key)); } catch { return null; }
}
function save(name, key, value) {
  try {
    if (value) globalThis[name].setItem(key, JSON.stringify(value));
    else globalThis[name].removeItem(key);
  } catch { /* The page still works. */ }
}

export function keepVisit(visit, remember = false) {
  save('sessionStorage', tabKey, visit);
  if (visit && remember) save('localStorage', deviceKey, {back:visit.back, employer:visit.employer, until:Date.now() + keepFor});
}
export function forgetPage(back) {
  keepVisit(null);
  if (load('localStorage', deviceKey)?.back === back) save('localStorage', deviceKey, null);
}
export function rememberedPage(now = Date.now()) {
  const page = load('localStorage', deviceKey);
  return pageLink.test(page?.back) && page.until > now ? {back:page.back, employer:line(page.employer, 80)} : null;
}
export function employerVisit() {
  const visit = load('sessionStorage', tabKey);
  if (!Array.isArray(visit?.picks) || visit.picks.length !== 3 || !visit.picks.every(id => typeof id === 'string')) return null;
  const asks = {};
  for (const [id, duties] of Object.entries(visit.asks ?? {})) {
    if (Array.isArray(duties) && duties.length && duties.every(duty => line(duty, 110))) asks[id] = duties;
  }
  return {focus:visit.focus, picks:visit.picks, back:visit.back, employer:line(visit.employer, 80), asks};
}

// Which duties each project, or the experience page, answers.
export function postingAsks(page) {
  const asks = {};
  for (const {duty, links} of page.matches) {
    for (const id of new Set(links.map(name => name.split(':').at(-1)))) (asks[id] ??= []).push(duty);
  }
  return asks;
}
export function greeting(id, visit = employerVisit()) {
  if (!visit?.employer) return null;
  const duties = Object.hasOwn(visit.asks, id) ? visit.asks[id].map(duty => '“' + duty.replace(/[\s.,;:]+$/, '') + '”') : [];
  return {
    hello: 'Hey ' + visit.employer + (/[.!?]$/.test(visit.employer) ? '' : '.'),
    line: duties.length ? 'From your posting: ' + new Intl.ListFormat('en-CA').format(duties) + (id === 'about' ? '. My evidence is under Experience.' : '. Here is my evidence.')
      : visit.picks.includes(id) ? 'I picked this one with your posting in mind.' : '',
  };
}
// Employer names and duties are other people's words, so they only ever become text.
export function showGreeting(node, note, hello = true) {
  node.hidden = !note || !(hello || note.line);
  if (node.hidden) return node.replaceChildren();
  const parts = [];
  if (hello) {
    const name = document.createElement('strong');
    name.textContent = note.hello;
    parts.push(name);
  }
  if (note.line) {
    const text = document.createElement('span');
    text.textContent = note.line;
    parts.push(text);
  }
  node.replaceChildren(...parts.flatMap((part, i) => i ? [' ', part] : [part]));
}
