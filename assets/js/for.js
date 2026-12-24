import { matchLinks, openFile, pageProblems, parseLink } from './employer-page.js';
import { counters, linksFor, request, unlock } from './selection.js';
import { mountStudy } from './study-view.js';
import { employerVisit, forgetPage, keepVisit, postingAsks, rememberedPage } from './employer-visit.js';

const byId = id => document.getElementById(id);
const write = (id,text) => { byId(id).textContent = text; };
const el = (tag,text,cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const query = new URLSearchParams(location.search);
const here = location.pathname + location.search + location.hash;
// Unpublished drafts exist only on the computer that is preparing them.
const drafting = query.has('draft') && ['127.0.0.1','localhost'].includes(location.hostname);
const resumes = [...document.querySelectorAll('[data-resume]')];
const dialog = byId('resume-dialog');
const general = {url:'assets/documents/mina-soliman-resume.pdf', image:'assets/img/workshop-resume-preview.png'};

function offerResume(label,url) {
  for (const link of resumes) {
    link.textContent = label;
    if (url) {
      link.href = url;
      link.dataset.event = 'resume';
      link.removeAttribute('aria-disabled');
    } else {
      link.removeAttribute('href');
      link.removeAttribute('data-event');
      link.setAttribute('aria-disabled','true');
    }
  }
  if (url) byId('again').href = url;
}
function showImage(url) {
  for (const id of ['cv-image','dialog-image']) byId(id).src = url;
}
const blobURL = (bytes,type) => URL.createObjectURL(new Blob([bytes],{type}));
async function loadResume(read) {
  const image = read('preview').then(bytes => showImage(blobURL(bytes,'image/webp')));
  try {
    const bytes = await read('resume');
    if (new TextDecoder().decode(bytes.subarray(0,5)) !== '%PDF-') throw new Error('Not a PDF');
    offerResume('Résumé for this role ↓',blobURL(bytes,'application/pdf'));
    write('cv-title','');
    byId('cv-title').append('The résumé I sent ',el('em','with this application'));
    await image.catch(() => {
      // The PDF is right even when its picture is missing. Never show another résumé beside it.
      for (const id of ['cv-image','dialog-image']) byId(id).hidden = true;
      write('cv-note','One press downloads the PDF.');
    });
  } catch {
    offerResume('General résumé ↓',general.url);
    showImage(general.image);
    await image.catch(() => {});
    showImage(general.image);
  }
}
function matchRow(match,page,library) {
  const row = el('div',null,'row'), proof = el('div'), links = el('div',null,'links'), fact = el('div',null,'fact');
  for (const {label,url,event} of matchLinks(match,page,library)) {
    const link = el('a',label);
    link.href = url;
    link.dataset.event = event;
    links.append(link);
  }
  proof.append(el('p',match.evidence),links);
  fact.append(el('strong',match.figure),el('span',match.label));
  row.append(el('h3','“'+match.duty+'”'),proof,fact);
  return row;
}
function show(page,library,ref) {
  const lead = library.projects[page.picks[0]], urls = linksFor(page.picks[0],page.topic,library);
  byId('for').replaceChildren(el('strong','For '+page.employer));
  write('role',page.role);
  byId('title').replaceChildren(el('span',page.headline[0]),' ',el('em',page.headline[1]));
  write('intro',page.intro);
  write('start',page.start);
  write('term',page.term);
  byId('photo').src = 'assets/img/'+lead.image;
  byId('photo').alt = lead.alt;
  byId('visual').href = urls.page;
  write('figure',lead.figure);
  write('caption',lead.caption);
  byId('matches').replaceChildren(...page.matches.map(match => matchRow(match,page,library)));
  byId('all').href = urls.all;
  byId('workbench').href = urls.bench.split('#')[0];
  write('made','I made this page for my application. It is not affiliated with '+page.employer+'.');
  document.title = page.role+' · Mina Soliman';
  for (const id of ['when','fit','see-fit','see-study']) byId(id).hidden = false;
  // Coming back to this page in the same tab is still one opening.
  const track = counters(ref,query.has('preview'),employerVisit()?.back === here);
  mountStudy(byId('study'),{kind:page.study, seed:page.seed, onInspect:() => track('study')});
}
function fallBack(error) {
  write('for','Selected work');
  offerResume('General résumé ↓',general.url);
  byId('retry').hidden = false;
  if (drafting) {
    byId('draft').hidden = false;
    write('draft','This draft cannot be shown: '+error.message);
  }
  forgetPage(here);
  document.body.dataset.ready = 'fallback';
}
async function open(link) {
  const library = await (await fetch('assets/data/work.json',{referrerPolicy:'no-referrer'})).json();
  let page, ref, read;
  if (drafting) {
    const local = async (name,type) => {
      const res = await fetch('/draft/'+name);
      if (!res.ok) throw new Error('No draft '+name);
      return res[type]();
    };
    page = await local('page.json','json');
    read = async kind => new Uint8Array(await local(kind,'arrayBuffer'));
    byId('draft').hidden = false;
  } else {
    const ask = async (route,data,wait) => {
      const res = await request(route,data,wait);
      return res.ok ? res.json() : null;
    };
    ({ref,data:page} = await unlock(link.token,p_ref => ask('get',{p_ref})));
    read = kind => openFile(link.token,kind,(p_ref,p_kind) => ask('file',{p_ref,p_kind},20000));
  }
  const problems = pageProblems(page,library);
  if (problems.length) throw new Error(problems.join('. '));
  offerResume('Preparing résumé…');
  show(page,library,ref);
  // The rest of the site greets this employer until the tab closes. This browser keeps the way back,
  // unless the page was opened only to check it.
  const remember = !drafting && !query.has('preview');
  keepVisit({focus:library.topics[page.topic].focus, picks:page.picks, back:here, employer:page.employer, asks:postingAsks(page)}, remember);
  byId('kept').hidden = !remember;
  document.body.dataset.ready = 'employer';
  await loadResume(read);
  document.body.dataset.resume = 'ready';
}

for (const button of document.querySelectorAll('[data-jump]')) {
  // The key lives after the #, so these jumps must leave the address alone.
  button.addEventListener('click',() => {
    const target = byId(button.dataset.jump);
    target.scrollIntoView();
    if (target.tabIndex === -1 && target.hasAttribute('tabindex')) target.focus({preventScroll:true});
  });
}
for (const link of resumes) {
  // The native download and the preview share one press.
  link.addEventListener('click',event => {
    if (!link.hasAttribute('href')) return event.preventDefault();
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.dialog-page').scrollTop = 0;
  });
}
dialog.addEventListener('click',event => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
});
byId('retry-link').addEventListener('click',() => location.reload());
byId('forget').addEventListener('click',() => {
  forgetPage(here);
  write('kept','This browser no longer keeps a link to this page. Your own link still works.');
});
window.addEventListener('hashchange',() => location.reload());

const link = parseLink(location.hash);
if (link || drafting) {
  write('for','Opening the page for this link…');
  open(link).catch(fallBack);
} else if (location.hash.length > 1) fallBack(new Error('No key'));
else {
  const page = rememberedPage();
  if (page) {
    const back = el('a',page.employer ? 'Open the page for '+page.employer+' →' : 'Open your page →');
    back.href = page.back;
    byId('for').replaceChildren(back);
  }
  document.body.dataset.ready = 'general';
}
