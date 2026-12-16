import { selection, linksFor, counters } from './selection.js';
import { studyModel } from './study-models.js';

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
  const picture=link('',urls.page,'case');
  picture.append(img);
  const box=el('div');
  const title=el('h3');
  title.append(link(item.name,urls.page,'case'));
  box.append(el('span','0'+index+' / '+item.type,'mono'),title,el('p',item.summary));
  const actions=el('div',null,'links');
  actions.append(link('Project notes ↗',urls.page,'case'),link('Open in 3D ↗',urls.bench,'workbench'));
  if (urls.github) actions.append(link('GitHub ↗',urls.github,'github'));
  box.append(actions);
  row.append(picture,box);
  return row;
}

const svgEl=(tag,attrs={},text='')=>{
  const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [name,value] of Object.entries(attrs)) n.setAttribute(name,String(value));
  if (text) n.textContent=text;
  return n;
};
function chart(model) {
  const container=byId('chart');
  const w=Math.max(270,Math.floor(container.clientWidth)), h=Math.min(340,Math.max(210,w*.43));
  const svg=svgEl('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':model.title+'. '+model.yLabel+' by '+model.xLabel+'. '+model.takeaway});
  const vals=model.lines.flatMap(l=>l.values);
  const low=Math.min(...vals),high=Math.max(...vals);
  const span=Math.max(high-low,1);
  const y0=Math.max(0,low-.12*span),y1=high+.12*span;
  const last=model.lines[0].values.length-1;
  const x=i=>51+(w-65)*i/last;
  const y=v=>32+(h-64)*(1-(v-y0)/(y1-y0));
  svg.append(svgEl('text',{x:0,y:12},model.yLabel));
  for(let i=0;i<=4;i++){
    const v=y0+(y1-y0)*i/4;
    svg.append(svgEl('line',{x1:x(0),x2:x(last),y1:y(v),y2:y(v)}));
    svg.append(svgEl('text',{x:43,y:y(v)+4,'text-anchor':'end'},String(Number(v.toFixed(span<3?2:1)))));
    const tick=Math.round(i*last/4);
    svg.append(svgEl('text',{x:x(tick),y:h-8,'text-anchor':'middle'},String(tick)));
  }
  model.lines.forEach((l,i)=>{
    const g=svgEl('g',{'class':'trace t'+i});
    g.append(svgEl('polyline',{points:l.values.map((v,j)=>x(j)+','+y(v)).join(' '),fill:'none','stroke-width':'2.7','stroke-linejoin':'round'}));
    l.values.forEach((v,j)=>{
      const dot=svgEl('circle',{cx:x(j),cy:y(v),r:j===last?4.5:2.6});
      dot.append(svgEl('title',{},l.name+' · '+j+' · '+v));
      g.append(dot);
    });
    svg.append(g);
  });
  container.replaceChildren(svg);
  write('xaxis',model.xLabel);
}
function study(data,track) {
  const update=value=>studyModel(data.study,data.seed,value);
  let model=update();
  const range=byId('setting');
  byId('study').hidden=false;
  byId('try').hidden=false;
  write('question',model.question);
  write('parameter',model.label);
  write('exercise','Independent study  /  '+model.title+'  /  Synthetic data');
  write('method',model.method);
  write('limits-note',model.assumptions);
  byId('legend').replaceChildren(...model.lines.map((l,i)=>el('span',l.name,'t'+i)));
  for(const k of ['min','max','step']) range[k]=model[k];
  byId('limits').replaceChildren(...[model.min,model.max].map(v=>el('span',String(v))));
  function draw(value) {
    model=update(value);
    range.value=model.current;
    const shown=model.current+' '+model.unit;
    range.setAttribute('aria-valuetext',shown);
    write('amount',shown);
    byId('metrics').replaceChildren(...model.metrics.map(m=>{
      const group=el('div');
      group.append(el('dt',m.label),el('dd',m.value));
      return group;
    }));
    write('finding',model.takeaway);
    chart(model);
  }
  draw(model.initial);
  range.addEventListener('input',e=>{ draw(range.valueAsNumber); if(e.isTrusted) track('study'); });
  byId('reset').addEventListener('click',()=>{draw(model.initial);range.focus({preventScroll:true});});
  new ResizeObserver(()=>chart(model)).observe(byId('chart'));
}
function show(lib,data) {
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
  const track=counters(data.ref);
  if(data.level==='priority') study(data,track);
  document.body.dataset.ready=data.unavailable?'fallback':'true';
  if (location.hash==='#study' || location.hash==='#related') byId(location.hash.slice(1)).scrollIntoView();
}
async function render() {
  const lib=await (await fetch('assets/data/work.json',{referrerPolicy:'no-referrer'})).json();
  const locationURL=new URL(location.href);
  const resolve=selection(lib,locationURL);
  // Render the right subject immediately, even during an edge cold start.
  if (locationURL.searchParams.has('v')) {
    const topic=locationURL.searchParams.get('topic');
    if (Object.hasOwn(lib.topics,topic)) {
      show(lib,{topic,picks:lib.topics[topic].picks,level:'standard'});
      document.body.dataset.ready='loading';
    }
  }
  show(lib,await resolve);
}
byId('retry-link').addEventListener('click',()=>location.reload());
render().catch(()=>{document.body.dataset.ready='fallback';byId('retry').hidden=false;});
