import { selection, linksFor, counters } from './selection.js';
import { mountStudy } from './study-view.js';

const byId = id => document.getElementById(id);
const write = (id, text) => { byId(id).textContent=text; };
const el = (tag,value,cls) => {
  const n=document.createElement(tag);
  if (value) n.textContent=value;
  if (cls) n.className=cls;
  return n;
};
function link(label,url,action) {
  const a=el('a',label);
  a.href=url;
  a.dataset.event=action;
  return a;
}

function projectRow(id,index,lib,topic) {
  const item=lib.projects[id];
  const urls=linksFor(id,topic,lib);
  const row=el('article');
  const img=el('img');
  img.src='assets/img/'+item.image;
  img.loading='lazy';
  img.alt=item.alt;
  const picture=link('',id==='utek' ? img.src : urls.page,'case');
  picture.append(img);
  const box=el('div');
  const title=el('h3');
  title.append(link(item.name,urls.page,'case'));
  box.append(el('span','0'+index+' / '+item.type,'mono'),title,el('p',item.summary));
  const actions=el('div',null,'links');
  actions.append(link('Project notes ↗',urls.page,'case'),link('Open in 3D ↗',urls.bench,'workbench'));
  if (id==='utek') actions.append(link('View certificate ↗',img.src,'case'));
  if (urls.github) actions.append(link('GitHub ↗',urls.github,'github'));
  box.append(actions);
  row.append(picture,box);
  return row;
}

function show(lib,data,loading=false) {
  const {topic,picks}=data;
  const def=lib.topics[topic], item=lib.projects[picks[0]], urls=linksFor(picks[0],topic,lib);
  write('field',def.field);
  if (data.unavailable) {
    write('for','Showing the topic collection');
    byId('retry').hidden=false;
  }
  byId('title').replaceChildren(el('span',def.heading),' ',el('em',def.emphasis));
  write('intro',def.intro);
  if (data.employer) {
    byId('for').replaceChildren('Selected for ',el('strong',data.employer));
    byId('why').hidden=false;
    write('why','I picked these projects for '+data.employer+' because they cover '+lib.projects[picks[1]].reason+' and '+lib.projects[picks[2]].reason+'.');
    document.title=def.field+' · Mina Soliman';
  }
  for(const key of ['visual','lead']) byId(key).href=urls.page;
  if (byId('photo').getAttribute('src')!=='assets/img/'+item.image) byId('photo').src='assets/img/'+item.image;
  byId('photo').alt=item.alt;
  const certificate=byId('certificate');
  certificate.hidden=picks[0]!=='utek';
  if (!certificate.hidden) {
    certificate.href=byId('photo').src;
    byId('visual').href=certificate.href;
  } else certificate.removeAttribute('href');
  byId('code').hidden=!urls.github;
  if (urls.github) { byId('code').href=urls.github; write('code','GitHub notes ↗'); } else byId('code').removeAttribute('href');
  byId('all').href=urls.all;
  byId('bench').href=urls.bench;
  byId('more').href='#related';
  write('category','01 / '+item.type);
  write('project',item.name);
  write('figure',item.figure);
  write('caption',item.caption);
  write('evidence',item.summary);
  byId('others').replaceChildren(...picks.slice(1).map((id,i)=>projectRow(id,i+2,lib,topic)));
  if (loading) return;
  const track=counters(data.ref);
  // The encrypted selection keeps its own seed. General and degraded views
  // use the same public study without requiring a second remote request.
  mountStudy(byId('study'), {kind:data.study || def.study, seed:data.seed, onInspect:()=>track('study')});
  byId('try').hidden=false;
  document.body.dataset.ready=data.unavailable?'fallback':'true';
  if (location.hash==='#study' || location.hash==='#related') {
    const target=byId(location.hash.slice(1));
    // Resolve after layout, including the image aspect ratio. Smooth scrolling
    // while the formerly hidden section grows can overshoot the requested plot.
    requestAnimationFrame(()=>{ if(location.hash==='#'+target.id) target.scrollIntoView({behavior:'instant'}); });
  }
}
async function render() {
  const lib=await (await fetch('assets/data/work.json',{referrerPolicy:'no-referrer'})).json();
  const locationURL=new URL(location.href);
  const resolve=selection(lib,locationURL);
  // Render the right subject immediately, even during an edge cold start.
  if (locationURL.searchParams.has('v')) {
    const topic=locationURL.searchParams.get('topic');
    if (Object.hasOwn(lib.topics,topic)) {
      show(lib,{topic,picks:lib.topics[topic].picks,level:'standard'},true);
      document.body.dataset.ready='loading';
    }
  }
  show(lib,await resolve);
}
byId('retry-link').addEventListener('click',()=>location.reload());
render().catch(()=>{document.body.dataset.ready='fallback';byId('retry').hidden=false;});
