// Opaque links contain no posting, employer name or applicant details.
import { profiles, briefs } from './visitor-profiles.js';
const endpoint = 'https://amugjqxovsskufqtztml.supabase.co/functions/v1/selections/';
const apiKey = 'sb_publishable_9R3O1pZPMeEFAtNaLZRYHQ_Wk4G8hRt';
const site = 'https://minasoliman.ca';
const actions = ['view','study','case','github','resume','contact','workbench'];
const decode = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_','/')), c => c.charCodeAt(0));

export function linksFor(id,topic,library) {
  const item = library.projects[id];
  const {focus,study} = library.topics[topic];
  const params = new URLSearchParams({focus});
  if (Object.hasOwn(briefs,topic) && briefs[topic].label === profiles[focus]?.label) params.set('brief',topic);
  const [page,anchor] = item.url.split('#');
  // Keep the chosen exercise when several topics share the same broad focus.
  // Only public catalogue keys travel to the Projects page.
  const portfolio = new URLSearchParams(params);
  portfolio.set('model',study);
  return {
    page:page+'?'+(page==='projects.html'?portfolio:params)+(anchor ? '#'+anchor : ''),
    bench:'workbench.html?'+params+'#bench-'+id,
    github:item.repo ? 'https://github.com/Mini34/'+item.repo+'/tree/'+item.commit+'#'+item.section : '',
    all:'projects.html?'+portfolio,
  };
}
export function validSelection(data,topic,library) {
  const def = library.topics[topic];
  return Object.hasOwn(library.topics,topic) && data?.version === 1 && data.topic === topic &&
    ['standard','targeted','priority'].includes(data.level) &&
    typeof data.employer === 'string' && data.employer.length <= 96 &&
    (data.level !== 'standard' || !data.employer) &&
    Number.isSafeInteger(data.seed) && data.seed >= 0 && data.seed <= 4294967295 &&
    data.study === def.study && Array.isArray(data.picks) && data.picks.length === 3 &&
    new Set(data.picks).size === 3 && data.picks[0] === def.picks[0] &&
    data.picks.every(id => Object.hasOwn(library.projects,id));
}
// The service sees only a one-way reference. The key stays in the link.
export async function reference(token) {
  if (!/^[\w-]{22}$/.test(token)) throw new Error('Invalid selection');
  const raw = decode(token);
  if (raw.length !== 16 || btoa(String.fromCharCode(...raw)).replaceAll('+','-').replaceAll('/','_').slice(0,22)!==token)
    throw new Error('Invalid selection');
  const ref = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)), n=>n.toString(16).padStart(2,'0')).join('');
  return {raw,ref};
}
export async function openPacket(raw,value,label,limit) {
  if (typeof value !== 'string' || value.length > limit || !/^[\w-]{40,}$/.test(value)) throw new Error('Missing selection');
  const packet = decode(value);
  const key = await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  return new Uint8Array(await crypto.subtle.decrypt(
    {name:'AES-GCM',iv:packet.slice(0,12),additionalData:new TextEncoder().encode(label)},key,packet.slice(12)));
}
export async function unlock(token,read) {
  const {raw,ref} = await reference(token);
  const content = await openPacket(raw,await read(ref),ref,8000);
  return {ref, data:JSON.parse(new TextDecoder().decode(content))};
}
export function request(route,data,wait=6500) {
  return fetch(endpoint+route,{
    method:'POST', headers:{'Content-Type':'application/json',apikey:apiKey},
    body:JSON.stringify(data), redirect:'error', referrerPolicy:'no-referrer', credentials:'omit',
    signal:AbortSignal.timeout(wait), keepalive:route==='count',
  });
}
export async function selection(library,url) {
  let topic = url.searchParams.get('topic');
  if (!Object.hasOwn(library.topics,topic)) topic='general';
  const def = library.topics[topic];
  const token = url.searchParams.get('v');
  const example = url.searchParams.has('topic') && topic !== 'general' && !url.searchParams.has('v');
  const fallback = {topic,picks:def.picks,study:def.study,seed:6712,level:example?'priority':'standard',employer:''};
  if (url.origin !== site || !url.searchParams.has('v')) return fallback;
  const unavailable={...fallback,unavailable:true};
  if (!token || url.searchParams.getAll('v').length!==1 || url.searchParams.getAll('topic').length!==1) return unavailable;
  try {
    const {ref,data} = await unlock(token,async p_ref => {
      const res = await request('get',{p_ref});
      return res.ok ? res.json() : null;
    });
    if (validSelection(data,topic,library)) return {...data,ref};
  } catch { /* The topic view and project links work without the private service. */ }
  return unavailable;
}
export function optOut(nav,win) {
  return ['1','yes'].includes(nav.doNotTrack) || ['1','yes'].includes(win.doNotTrack) ||
    nav.globalPrivacyControl === true || win.globalPrivacyControl === true;
}
export function counters(ref, preview = location.hash === '#preview', returning = false) {
  const disabled = !ref || location.origin !== site || preview ||
    optOut(navigator,window) || document.prerendering === true;
  let stopped = disabled;
  const sent = new Set(returning ? ['view'] : []);
  const count = name => {
    if (stopped || !actions.includes(name) || sent.has(name) || optOut(navigator,window)) return;
    sent.add(name);
    try { request('count',{p_ref:ref,p_event:name}).catch(()=>{}); } catch { /* Optional analytics. */ }
  };
  if (!disabled) {
    const info=document.getElementById('privacy');
    info.hidden=false;
    document.getElementById('optout').addEventListener('click',()=>{
      stopped=true;
      info.textContent='Counting is off for the rest of this page view.';
    });
    const shown=()=>{if (document.visibilityState==='visible') count('view');};
    shown();
    document.addEventListener('visibilitychange',shown);
    document.addEventListener('click',e=>{
      const link = e.target.closest?.('a[data-event]');
      if (link && e.isTrusted) count(link.dataset.event);
    });
  }
  return count;
}
