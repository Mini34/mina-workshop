import test from 'node:test';
import assert from 'node:assert/strict';
import { visitMemory, endInvitation } from '../assets/js/visit-memory.js';
import { applicationLink } from './application-link.mjs';
import { focusKeys, briefs, getVisit, profiles, projectURL, tourOrder } from '../assets/js/visitor-profiles.js';
import { cleanName, endpointFor, signBook } from '../assets/js/collector.js';

const ids = ['aries','pico','utwind','safespool','microgrid','quality','can','trailhead','utek'];
test('every interest starts with three different relevant benches and still includes all nine', () => {
  assert.equal(focusKeys.length,5);
  for (const key of Object.keys(profiles)) {
    const visit = getVisit('?focus=' + key);
    const route = tourOrder(ids, visit.profile);
    assert.equal(route.length, ids.length);
    assert.deepEqual(route.slice(0,3),visit.profile.picks);
    assert.deepEqual(route.slice().sort(),ids.slice().sort());
  }
  assert.equal(getVisit('?focus=power').profile.picks[0],'utwind');
  assert.equal(getVisit('?focus=hardware').profile.picks[0],'pico');
  assert.equal(projectURL('pico'),'pico.html');
  assert.equal(projectURL('utwind'),'ut-wind.html');
  assert.equal(getVisit('?focus=__proto__').profile,null);
  assert.equal(getVisit('?focus=hardware&brief=backup-power').brief,'');
});

test('application URLs contain only approved engineering topics and no job text', () => {
  const example = applicationLink('Private Employer 12345 — Wind turbine converter power electronics');
  assert.equal(example,'https://minasoliman.ca/projects.html?focus=power&brief=converter-startup');
  assert.equal(applicationLink('unmatched opening'),'https://minasoliman.ca/projects.html');
  assert.throws(() => applicationLink('', 'a-visitor'));
  for (const id of Object.keys(briefs)) {
    const profile = getVisit(new URL(applicationLink('',id)).search).profile;
    assert.equal(profile,briefs[id]);
    assert.deepEqual(tourOrder(ids, profile).slice(0,3),profile.picks);
  }
});

test('the book accepts actual first-name characters but rejects contact data and markup', () => {
  for (const name of ['Sølvi','María José','Ali-Reza','أحمد','D’Arcy','怡君']) assert.equal(cleanName('  '+name+'  '),name);
  for (const name of ['a@example.ca','12345','<img>','', 'x'.repeat(33),'Alex\r\nGuest']) assert.equal(cleanName(name),'');
  assert.equal(endpointFor('sign','https://random.example'),null);
  assert.equal(endpointFor('sign','https://mini34.github.io','/signal-and-self/workbench.html'),null);
  assert.equal(endpointFor('collect','https://mini34.github.io','/signal-and-self/'),null);
  assert.equal(endpointFor('collect','https://mini34.github.io','/unrelated/projects.html'),null);
  assert.equal(endpointFor('sign','http://127.0.0.1:8491'),'http://127.0.0.1:8491/sign');
});

test('signatures send only a name and receipt ID with no cookies, referrer or query', async () => {
  const requests = [];
  const oldFetch = globalThis.fetch;
  globalThis.location = new URL('https://minasoliman.ca/workbench.html?focus=hardware');
  globalThis.fetch = async (url, options) => { requests.push({url,options}); return {status:204}; };
  try {
    assert.equal(await signBook('bad@example.ca','abc'),false);
    assert.equal(requests.length,0);
    const id = '124762ad-7817-4862-87af-a47a2b6705fe';
    assert.equal(await signBook('Alex',id),true);
    const {url,options} = requests[0];
    assert.ok(url.endsWith('/sign'));
    assert.deepEqual(JSON.parse(options.body),{first_name:'Alex',entry_id:id});
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    globalThis.fetch = async () => ({status:429});
    assert.equal(await signBook('Alex',id),false);
  } finally { globalThis.fetch = oldFetch; delete globalThis.location; }
});

function storage() {
  const entries = new Map();
  return {getItem:key=>entries.get(key) ?? null, setItem:(k,v)=>entries.set(k,v), removeItem:key=>entries.delete(key)};
}

test('a fresh tab can retrieve a pass without any receipt or contact details', () => {
  const localStorage = storage();
  const tab = () => visitMemory({localStorage, sessionStorage:storage()});
  const first = tab();
  assert.equal(first.visited(),false);
  first.remember({name:'  Léa ',signed:true,id:'private'});
  assert.equal(tab().visited(),true);
  assert.deepEqual(tab().card(),{name:'Léa',signed:true});
  assert.deepEqual(JSON.parse(localStorage.getItem('workshop:pass')),tab().card());
  tab().reset();
  assert.deepEqual(first.card(),{});
  assert.equal(tab().visited(),true);
  assert.equal(localStorage.getItem('workshop:pass'),null);
});

test('a dismissal persists without saving a name and legacy tab data migrates once', () => {
  const localStorage = storage(), sessionStorage = storage();
  visitMemory({localStorage,sessionStorage}).remember();
  const next = visitMemory({localStorage,sessionStorage:storage()});
  assert.ok(next.visited());
  assert.deepEqual(next.card(),{});
  const fresh = storage();
  sessionStorage.setItem('workshop:pass',JSON.stringify({name:'Kai'}));
  visitMemory({localStorage:fresh,sessionStorage});
  assert.equal(sessionStorage.getItem('workshop:pass'),null);
  assert.deepEqual(visitMemory({localStorage:fresh}).card(),{name:'Kai',signed:false});
  fresh.setItem('workshop:pass','{"name":"<svg>"}');
  assert.deepEqual(visitMemory({localStorage:fresh}).card(),{});
  fresh.setItem('workshop:pass','{broken');
  assert.deepEqual(visitMemory({localStorage:fresh}).card(),{});
});

test('denied storage still allows saving and clearing within a visit', () => {
  const unavailable = new Proxy({}, {get(){ throw new Error('denied'); }});
  const current = visitMemory(unavailable);
  current.remember({name:'Ren'});
  assert.equal(current.card().name,'Ren');
  current.reset();
  assert.ok(current.visited());
  assert.deepEqual(current.card(),{});
  const sessionStorage = storage();
  visitMemory({sessionStorage}).remember({name:'Sam'});
  assert.equal(visitMemory({sessionStorage}).card().name,'Sam');
});

test('only the settled final frame invites a visitor and rolling back cancels it', () => {
  const waiting = new Set();
  const update = endInvitation(()=>{}, {
    setTimeout(callback,ms){assert.equal(ms,650); waiting.add(callback);return callback;},
    clearTimeout(id){waiting.delete(id);},
  });
  update(false);
  assert.equal(waiting.size,0);
  update(true);
  update(false);
  assert.equal(waiting.size,0);
  update(true);
  update(true);
  assert.equal(waiting.size,1);
});
